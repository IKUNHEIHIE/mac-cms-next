import http from "node:http";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzip, gzip } from "node:zlib";
import { promisify } from "node:util";
import next from "next";
import { createClient } from "redis";

try {
  process.loadEnvFile?.(".env");
} catch {}

if (!process.env.NODE_ENV) process.env.NODE_ENV = "production";

const PORT = Number(process.env.PORT || "3060");
const HOST = process.env.HOST || "0.0.0.0";
const REDIS_URL = process.env.REDIS_URL || "";
const HTML_TTL = Math.max(10, Number(process.env.HTML_CACHE_SECONDS || "300"));
const HTML_STALE_TTL = Math.max(30, Number(process.env.HTML_STALE_SECONDS || "120"));
const MAX_BODY = 2 * 1024 * 1024;
const L1_MAX_ENTRIES = Math.max(16, Number(process.env.L1_CACHE_ENTRIES || "64"));
const L1_MAX_BYTES = Math.max(1024 * 1024, Number(process.env.L1_CACHE_MB || "12") * 1024 * 1024);
const MAX_CONCURRENT_SSR = Math.max(1, Number(process.env.SSR_CONCURRENCY || "4"));
const MAX_SSR_QUEUE = Math.max(8, Number(process.env.SSR_QUEUE_LIMIT || "32"));
const SSR_QUEUE_TIMEOUT_MS = 12_000;
const RATE_LIMIT_ENABLED = process.env.RATE_LIMIT_DISABLE !== "1";
const RATE_LIMIT_SEARCH = Math.max(5, Number(process.env.RATE_LIMIT_SEARCH || "30"));
const RATE_LIMIT_SHOW = Math.max(10, Number(process.env.RATE_LIMIT_SHOW || "60"));
const RATE_LIMIT_API = Math.max(20, Number(process.env.RATE_LIMIT_API || "120"));

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

const BUILD_ID = (() => {
  try {
    return readFileSync(".next/BUILD_ID", "utf8").trim() || "dev";
  } catch {
    return "dev";
  }
})();
const PREFIX = `mac:cms:html:${BUILD_ID}:`;
const VERSION_KEY = "mac:cms:htmlver";
const EXTRA_KEY = "mac:cms:extra";
const ADMIN_PATH_KEY = "mac:cms:admin-path";
const RESERVED_ADMIN_PATHS = ["/api", "/api.php", "/vod", "/user", "/art", "/topic", "/map", "/label", "/search", "/gbook", "/website", "/manga", "/actor", "/role", "/rss", "/media", "/player", "/theme", "/_next", "/favicon.ico", "/robots.txt", "/sitemap.xml"];
const SKIP_PREFIXES = ["/admin", "/api", "/user", "/media", "/player", "/_next", "/theme", "/rss"];

let adminPathCache = { value: "/admin", at: 0 };
let extraAllowCache = { value: false, at: 0 };
let versionCache = { value: "0", at: 0 };

let redis = null;

async function initRedis() {
  if (!REDIS_URL) return;
  const client = createClient({
    url: REDIS_URL,
    socket: {
      connectTimeout: 800,
      reconnectStrategy: (retries) => Math.min(5000, 100 * Math.min(retries + 1, 50)),
    },
  });
  client.on("error", () => {});
  client.on("ready", () => {
    redis = client;
  });
  try {
    await client.connect();
    redis = client;
    console.log("[cache] redis connected");
  } catch {
    console.warn("[cache] redis unavailable, running without page cache");
  }
}

// ---------------------------------------------------------------------------
// Bounded in-process L1 LRU cache storing compressed (gzip) HTML pages
// ---------------------------------------------------------------------------
const l1Pages = new Map();
let l1Bytes = 0;

function l1PageGet(key) {
  const entry = l1Pages.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.staleUntil) {
    l1Pages.delete(key);
    l1Bytes -= entry.bytes;
    return null;
  }
  l1Pages.delete(key);
  l1Pages.set(key, entry);
  return entry;
}

function l1PageSet(key, entry) {
  const existing = l1Pages.get(key);
  if (existing) {
    l1Pages.delete(key);
    l1Bytes -= existing.bytes;
  }
  if (entry.bytes > L1_MAX_BYTES / 2) return;
  while (l1Pages.size >= L1_MAX_ENTRIES || l1Bytes + entry.bytes > L1_MAX_BYTES) {
    const oldestKey = l1Pages.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = l1Pages.get(oldestKey);
    l1Pages.delete(oldestKey);
    if (oldest) l1Bytes -= oldest.bytes;
  }
  l1Pages.set(key, entry);
  l1Bytes += entry.bytes;
}

function l1PageDel(key) {
  const existing = l1Pages.get(key);
  if (existing) {
    l1Pages.delete(key);
    l1Bytes -= existing.bytes;
  }
}

// ---------------------------------------------------------------------------
// SSR Concurrency Semaphore (protects small-RAM hosts from traffic spikes)
// ---------------------------------------------------------------------------
let activeSsr = 0;
const ssrQueue = [];

function acquireSsrSlot() {
  if (activeSsr < MAX_CONCURRENT_SSR) {
    activeSsr++;
    return Promise.resolve(true);
  }
  if (ssrQueue.length >= MAX_SSR_QUEUE) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    const waiter = {
      settled: false,
      grant() {
        if (this.settled) return false;
        this.settled = true;
        clearTimeout(this.timer);
        activeSsr++;
        resolve(true);
        return true;
      },
      timer: null,
    };
    waiter.timer = setTimeout(() => {
      if (waiter.settled) return;
      waiter.settled = true;
      const idx = ssrQueue.indexOf(waiter);
      if (idx >= 0) ssrQueue.splice(idx, 1);
      resolve(false);
    }, SSR_QUEUE_TIMEOUT_MS);
    ssrQueue.push(waiter);
  });
}

function releaseSsrSlot() {
  activeSsr = Math.max(0, activeSsr - 1);
  while (activeSsr < MAX_CONCURRENT_SSR && ssrQueue.length > 0) {
    const nextWaiter = ssrQueue.shift();
    if (nextWaiter && nextWaiter.grant()) break;
  }
}

// ---------------------------------------------------------------------------
// Built-in per-IP sliding-window rate limiter for uncached expensive routes
// ---------------------------------------------------------------------------
const rateBuckets = new Map();
const RATE_WINDOW_MS = 60_000;
const MAX_RATE_BUCKETS = 10_000;

function extractClientIp(req) {
  const cf = req.headers["cf-connecting-ip"];
  if (typeof cf === "string" && cf.trim()) return cf.trim();
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) return xff.split(",")[0].trim();
  const real = req.headers["x-real-ip"];
  if (typeof real === "string" && real.trim()) return real.trim();
  return req.socket?.remoteAddress || "127.0.0.1";
}

function isLoopbackIp(ip) {
  return ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
}

function checkRateLimit(bucketKey, limit) {
  if (!RATE_LIMIT_ENABLED) return true;
  const now = Date.now();
  let bucket = rateBuckets.get(bucketKey);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) {
    if (!bucket && rateBuckets.size >= MAX_RATE_BUCKETS) {
      const oldest = rateBuckets.keys().next().value;
      if (oldest !== undefined) rateBuckets.delete(oldest);
    }
    bucket = { start: now, count: 1 };
    rateBuckets.set(bucketKey, bucket);
    return true;
  }
  bucket.count++;
  return bucket.count <= limit;
}

setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS;
  for (const [k, b] of rateBuckets.entries()) {
    if (b.start < cutoff) rateBuckets.delete(k);
  }
}, 60_000).unref();

// ---------------------------------------------------------------------------
// Singleflight map for coalescing concurrent uncached SSR renders
// ---------------------------------------------------------------------------
const inflight = new Map();

function isCacheable(req, url) {
  if (!redis?.isReady) return false;
  if (req.method !== "GET") return false;
  if (!/text\/html/i.test(req.headers.accept || "")) return false;
  if (req.headers.rsc || req.headers["next-router-state-tree"] || req.headers["next-router-prefetch"]) return false;
  if (req.headers.authorization) return false;
  if (/no-cache|no-store/i.test(req.headers["cache-control"] || "")) return false;
  const cookie = req.headers.cookie || "";
  if (/(?:^|;\s*)(?:mac_user|mac_admin)=/.test(cookie)) return false;
  const path = url.pathname;
  if (SKIP_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) return false;
  if (path === "/favicon.ico" || path === "/favicon.png") return false;
  return true;
}

function normalizeAdminPath(value) {
  let path = String(value || "").trim();
  if (!path) return "/admin";
  if (!path.startsWith("/")) path = `/${path}`;
  path = path.replace(/\/+$/, "");
  if (!/^\/[A-Za-z0-9_-]{2,32}$/.test(path)) return "/admin";
  if (RESERVED_ADMIN_PATHS.some((reserved) => path === reserved || path.startsWith(`${reserved}/`))) return "/admin";
  return path;
}

async function getAdminPath() {
  if (!redis?.isReady) return "/admin";
  if (Date.now() - adminPathCache.at < 5000) return adminPathCache.value;
  let value = "/admin";
  try {
    const raw = await redis.get(ADMIN_PATH_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        value = normalizeAdminPath(typeof parsed === "string" ? parsed : raw);
      } catch {
        value = normalizeAdminPath(raw);
      }
    }
  } catch {}
  adminPathCache = { value, at: Date.now() };
  return value;
}

async function extraAllowsCache() {
  if (!redis?.isReady) return false;
  if (Date.now() - extraAllowCache.at < 5000) return extraAllowCache.value;
  let value = false;
  try {
    const raw = await redis.get(EXTRA_KEY);
    if (raw) {
      const extra = JSON.parse(raw);
      value = !extra?.safety?.ipBlacklist;
    }
  } catch {
    value = false;
  }
  extraAllowCache = { value, at: Date.now() };
  return value;
}

async function getCacheVersion() {
  if (!redis?.isReady) return "0";
  if (Date.now() - versionCache.at < 3000) return versionCache.value;
  let value = "0";
  try {
    value = (await redis.get(VERSION_KEY)) || "0";
  } catch {}
  versionCache = { value, at: Date.now() };
  return value;
}

function cacheKey(req, url, version) {
  const host = req.headers.host || "localhost";
  const digest = createHash("sha1").update(`${host}|${url.pathname}${url.search}`).digest("hex");
  return `${PREFIX}${version}:${digest}`;
}

function toBuffer(chunk, encoding) {
  if (Buffer.isBuffer(chunk)) return chunk;
  if (typeof chunk === "string") return Buffer.from(chunk, encoding === "latin1" ? "latin1" : "utf8");
  if (chunk instanceof Uint8Array) return Buffer.from(chunk);
  return null;
}

function safeHeaders(headers) {
  const out = {};
  for (const [key, value] of Object.entries(headers)) {
    if (value === undefined) continue;
    if (key === "set-cookie" || key === "connection" || key === "transfer-encoding" || key === "content-length") continue;
    if (key === "content-encoding" || key === "date") continue;
    out[key] = value;
  }
  return out;
}

async function buildAndStoreEntry(key, status, headers, chunks) {
  const body = Buffer.concat(chunks);
  const now = Date.now();
  let gzBuffer = null;
  try {
    gzBuffer = await gzipAsync(body, { level: 6 });
  } catch {}
  const cleanedHeaders = safeHeaders(headers);
  const freshUntil = now + HTML_TTL * 1000;
  const staleUntil = now + (HTML_TTL + HTML_STALE_TTL) * 1000;

  const entry = {
    status,
    headers: cleanedHeaders,
    gzBuffer,
    rawBuffer: gzBuffer ? null : body,
    bytes: gzBuffer ? gzBuffer.length : body.length,
    freshUntil,
    staleUntil,
  };
  l1PageSet(key, entry);

  // Store only gzipped payload in Redis to cut memory usage by >60%
  if (redis?.isReady) {
    const payload = JSON.stringify({
      status,
      headers: cleanedHeaders,
      gzip: gzBuffer ? gzBuffer.toString("base64") : null,
      body: gzBuffer ? null : body.toString("base64"),
      freshUntil,
      staleUntil,
    });
    void redis.set(key, payload, { EX: HTML_TTL + HTML_STALE_TTL + 60 }).catch(() => {});
  }
  return entry;
}

async function sendCachedEntry(req, res, entry, cacheStatus) {
  const acceptsGzip = /gzip/i.test(req.headers["accept-encoding"] || "");
  let body;
  let useGzip = false;
  if (acceptsGzip && entry.gzBuffer) {
    body = entry.gzBuffer;
    useGzip = true;
  } else if (entry.rawBuffer) {
    body = entry.rawBuffer;
  } else if (entry.gzBuffer) {
    body = await gunzipAsync(entry.gzBuffer);
  } else {
    return false;
  }

  const headers = {
    ...entry.headers,
    "content-length": String(body.length),
    "cache-control": `public, max-age=0, s-maxage=${HTML_TTL}`,
    "x-cache": cacheStatus,
  };
  if (useGzip) headers["content-encoding"] = "gzip";
  else delete headers["content-encoding"];
  const vary = String(headers.vary || "");
  if (!/accept-encoding/i.test(vary)) {
    headers.vary = vary ? `${vary}, Accept-Encoding` : "Accept-Encoding";
  }
  res.writeHead(entry.status || 200, headers);
  res.end(body);
  return true;
}

const refreshing = new Set();

function kickRefresh(req, url) {
  const host = req.headers.host || "localhost";
  const path = `${url.pathname}${url.search}`;
  const id = `${host}|${path}`;
  if (refreshing.has(id)) return;
  refreshing.add(id);
  const request = http.request(
    {
      hostname: "127.0.0.1",
      port: PORT,
      path,
      method: "GET",
      headers: {
        Accept: "text/html,application/xhtml+xml",
        Host: host,
        "User-Agent": "mac-cms-refresh",
        "x-cache-refresh": "1",
      },
    },
    (res) => {
      res.resume();
      res.on("end", () => refreshing.delete(id));
      res.on("error", () => refreshing.delete(id));
    },
  );
  request.on("error", () => refreshing.delete(id));
  request.on("close", () => refreshing.delete(id));
  request.setTimeout(15000, () => request.destroy());
  request.end();
}

async function handler(req, res, handle) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const adminPath = await getAdminPath();
  const path = url.pathname;
  let adminRoute = false;
  if (adminPath !== "/admin" && (path === adminPath || path.startsWith(`${adminPath}/`))) {
    req.url = `/admin${path.slice(adminPath.length)}${url.search}`;
    adminRoute = true;
  } else if (adminPath !== "/admin" && (path === "/admin" || path.startsWith("/admin/"))) {
    const target = `${adminPath}${path.slice("/admin".length)}${url.search}`;
    res.writeHead(307, { Location: target, "Cache-Control": "no-store" });
    res.end();
    return;
  }

  const userAgent = String(req.headers["user-agent"] || "");
  if (
    /GPTBot|ClaudeBot|Bytespider|CCBot|Google-Extended|cohere-ai/i.test(userAgent) &&
    (path.startsWith("/vod/show") || path.startsWith("/vod/search") || (path.startsWith("/vod/type") && url.search))
  ) {
    res.writeHead(429, { "Cache-Control": "no-store", "Retry-After": "3600", "Content-Type": "text/plain; charset=utf-8" });
    res.end("Too Many Requests");
    return;
  }

  const clientIp = extractClientIp(req);
  const cookie = req.headers.cookie || "";
  const isAdminSession = /(?:^|;\s*)mac_admin=/.test(cookie);
  const bypassRateLimit = isLoopbackIp(clientIp) || isAdminSession || req.headers["x-cache-refresh"] === "1";

  // Protect API endpoints from per-IP abuse (excluding internal cron)
  if (!bypassRateLimit && path.startsWith("/api/") && path !== "/api/cron") {
    if (!checkRateLimit(`api:${clientIp}`, RATE_LIMIT_API)) {
      res.writeHead(429, { "Cache-Control": "no-store", "Retry-After": "60", "Content-Type": "application/json; charset=utf-8" });
      res.end('{"code":0,"msg":"请求过于频繁，请稍后再试"}');
      return;
    }
  }

  let key = null;
  let cacheable = false;
  const refreshRequest = req.headers["x-cache-refresh"] === "1";

  if (!adminRoute && isCacheable(req, url)) {
    if (await extraAllowsCache()) {
      try {
        const version = await getCacheVersion();
        key = cacheKey(req, url, version);

        if (!refreshRequest) {
          // 1) Try L1 in-memory compressed page cache first (<0.5ms, 0 Redis IO)
          const l1Hit = l1PageGet(key);
          if (l1Hit) {
            const now = Date.now();
            const stale = now >= l1Hit.freshUntil;
            if (stale) kickRefresh(req, url);
            if (await sendCachedEntry(req, res, l1Hit, stale ? "STALE-L1" : "HIT-L1")) return;
          }

          // 2) Try Redis page cache
          const raw = await redis.get(key);
          if (raw) {
            const now = Date.now();
            const cached = JSON.parse(raw);
            const freshUntil = Number(cached.freshUntil) || 0;
            const staleUntil = Number(cached.staleUntil) || 0;
            const isFresh = freshUntil ? now < freshUntil : true;
            const isUsable = staleUntil ? now < staleUntil : true;
            if (isFresh || isUsable) {
              const gzBuffer = cached.gzip ? Buffer.from(cached.gzip, "base64") : null;
              const rawBuffer = !gzBuffer && cached.body ? Buffer.from(cached.body, "base64") : null;
              const entry = {
                status: cached.status || 200,
                headers: cached.headers || {},
                gzBuffer,
                rawBuffer,
                bytes: gzBuffer ? gzBuffer.length : rawBuffer ? rawBuffer.length : 0,
                freshUntil,
                staleUntil,
              };
              l1PageSet(key, entry);
              const stale = !isFresh;
              if (stale) kickRefresh(req, url);
              else void redis.expire(key, HTML_TTL + HTML_STALE_TTL + 60).catch(() => {});
              if (await sendCachedEntry(req, res, entry, stale ? "STALE" : "HIT")) return;
            }
            l1PageDel(key);
            void redis.del(key).catch(() => {});
          }
        }
      } catch {}
      cacheable = true;
    }
  }

  // Rate-limit uncached dynamic search / parameterized show queries to stop crawler floods
  if (!bypassRateLimit && url.search) {
    if (path === "/vod/search" && !checkRateLimit(`search:${clientIp}`, RATE_LIMIT_SEARCH)) {
      res.writeHead(429, { "Cache-Control": "no-store", "Retry-After": "60", "Content-Type": "text/plain; charset=utf-8" });
      res.end("搜索请求过于频繁，请稍后再试");
      return;
    }
    if (path.startsWith("/vod/show") && !checkRateLimit(`show:${clientIp}`, RATE_LIMIT_SHOW)) {
      res.writeHead(429, { "Cache-Control": "no-store", "Retry-After": "60", "Content-Type": "text/plain; charset=utf-8" });
      res.end("筛选请求过于频繁，请稍后再试");
      return;
    }
  }

  if (!cacheable || !key) {
    const isDynamicHtml =
      req.method === "GET" &&
      /text\/html/i.test(req.headers.accept || "") &&
      !SKIP_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
    if (isDynamicHtml) {
      const granted = await acquireSsrSlot();
      if (!granted) {
        res.writeHead(503, { "Cache-Control": "no-store", "Retry-After": "2", "Content-Type": "text/plain; charset=utf-8" });
        res.end("服务器繁忙，请稍后刷新");
        return;
      }
      try {
        await handle(req, res);
      } finally {
        releaseSsrSlot();
      }
      return;
    }
    await handle(req, res);
    return;
  }

  // 3) Singleflight: coalesce concurrent cache-miss requests for the same URL
  if (!refreshRequest && inflight.has(key)) {
    try {
      const sharedEntry = await inflight.get(key);
      if (sharedEntry && (await sendCachedEntry(req, res, sharedEntry, "COALESCED"))) {
        return;
      }
    } catch {}
  }

  const granted = await acquireSsrSlot();
  if (!granted) {
    res.writeHead(503, { "Cache-Control": "no-store", "Retry-After": "2", "Content-Type": "text/plain; charset=utf-8" });
    res.end("服务器繁忙，请稍后刷新");
    return;
  }

  let resolveFlight = null;
  let flightSettled = false;
  let storePending = false;
  const isFlightLeader = !inflight.has(key);
  const settleFlight = (val) => {
    if (!isFlightLeader || flightSettled) return;
    flightSettled = true;
    inflight.delete(key);
    resolveFlight?.(val);
  };
  if (isFlightLeader) {
    const flightPromise = new Promise((resolve) => {
      resolveFlight = resolve;
    });
    inflight.set(key, flightPromise);
  }

  req.headers["accept-encoding"] = "identity";

  const chunks = [];
  let size = 0;
  let overflow = false;
  const origWrite = res.write;
  const origEnd = res.end;

  res.write = function (chunk, encoding, callback) {
    const buf = toBuffer(chunk, encoding);
    if (buf) {
      if (size + buf.length <= MAX_BODY) {
        chunks.push(buf);
        size += buf.length;
      } else {
        overflow = true;
      }
    }
    return origWrite.call(res, chunk, encoding, callback);
  };

  res.end = function (chunk, encoding, callback) {
    const buf = toBuffer(chunk, encoding);
    if (buf) {
      if (size + buf.length <= MAX_BODY) {
        chunks.push(buf);
        size += buf.length;
      } else {
        overflow = true;
      }
    }
    if (!overflow && key) {
      const headers = res.getHeaders();
      const type = String(headers["content-type"] || "");
      if (res.statusCode === 200 && /text\/html/i.test(type) && !headers["set-cookie"]) {
        storePending = true;
        void buildAndStoreEntry(key, res.statusCode, headers, chunks)
          .then((entry) => settleFlight(entry))
          .catch(() => settleFlight(null));
      } else {
        settleFlight(null);
      }
    } else {
      settleFlight(null);
    }
    return origEnd.call(res, chunk, encoding, callback);
  };

  try {
    await handle(req, res);
  } finally {
    res.write = origWrite;
    res.end = origEnd;
    releaseSsrSlot();
    if (!storePending) {
      settleFlight(null);
    }
  }
}

let cronRunning = false;

function triggerInternalCron() {
  const secret = process.env.CRON_SECRET;
  if (cronRunning || !secret || process.env.INTERNAL_CRON === "0") return;
  cronRunning = true;
  const req = http.request(
    {
      hostname: "127.0.0.1",
      port: PORT,
      path: "/api/cron",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": "2",
        "x-cron-secret": secret,
        Host: process.env.WARM_HOST || "localhost",
      },
    },
    (res) => {
      res.resume();
      res.on("end", () => { cronRunning = false; });
      res.on("error", () => { cronRunning = false; });
    },
  );
  req.on("error", () => { cronRunning = false; });
  req.on("close", () => { cronRunning = false; });
  req.setTimeout(280000, () => req.destroy());
  req.end("{}");
}

function warmPath(path, host) {
  return new Promise((resolve) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: PORT,
        path,
        method: "GET",
        headers: {
          Accept: "text/html,application/xhtml+xml",
          Host: host,
          "User-Agent": "mac-cms-warmer",
        },
      },
      (res) => {
        res.resume();
        res.on("end", resolve);
        res.on("error", resolve);
      },
    );
    req.on("error", resolve);
    req.setTimeout(15000, () => {
      req.destroy();
      resolve();
    });
    req.end();
  });
}

async function warmPages() {
  if (!redis?.isReady || process.env.WARM_PAGES === "0") return;
  const host = process.env.WARM_HOST || "localhost";
  const paths = [
    "/",
    "/vod/show",
    "/vod/show/1",
    "/vod/show/2",
    "/vod/show/3",
    "/vod/show/4",
    "/vod/show/36",
    "/map",
    "/label/rank",
    "/label/update",
    "/topic",
    "/vod/search",
    "/vod/type/1",
    "/vod/type/2",
    "/vod/type/3",
    "/vod/type/4",
    "/vod/type/36",
  ];
  for (const path of [...paths, "/"]) await warmPath(path, host);
  try {
    const raw = await redis.get("mac:cms:settings");
    const settings = raw ? JSON.parse(raw) : null;
    const hot = String(settings?.site?.search_hot || "")
      .split(/[,，]/)
      .map((v) => v.trim())
      .filter(Boolean)
      .slice(0, 5);
    for (const word of hot) {
      await warmPath(`/vod/search?wd=${encodeURIComponent(word)}`, host);
    }
  } catch {}
  console.log(`[cache] warmed ${paths.length + 1} pages for ${host}`);
}

async function main() {
  const app = next({ dev: false, dir: process.cwd(), hostname: HOST, port: PORT });
  await app.prepare();
  await initRedis();
  const handle = app.getRequestHandler();

  const server = http.createServer((req, res) => {
    handler(req, res, handle).catch((err) => {
      console.error("[server]", err);
      if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      res.end("Internal Server Error");
    });
  });

  server.listen(PORT, HOST, () => {
    console.log(`[server] listening on ${HOST}:${PORT}`);
    setTimeout(() => {
      warmPages().catch(() => {});
    }, 100).unref();
    setInterval(() => {
      warmPages().catch(() => {});
    }, Math.max(60, Math.floor(HTML_TTL * 0.8)) * 1000).unref();
    setTimeout(() => {
      triggerInternalCron();
      setInterval(triggerInternalCron, 60_000).unref();
    }, 5000).unref();
  });

  const shutdown = () => {
    server.close(() => {
      const closing = app.close ? app.close() : Promise.resolve();
      Promise.resolve(closing).finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
