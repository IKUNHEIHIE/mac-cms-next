import { createClient } from "redis";
import { randomUUID } from "node:crypto";

type RedisClient = ReturnType<typeof createClient>;

type L1Entry = { value: unknown; expiresAt: number };

const L1_MAX_ENTRIES = 256;

const globalForRedis = globalThis as unknown as {
  __macRedis?: Promise<RedisClient | null>;
  __macRedisFailedAt?: number;
  __macL1?: Map<string, L1Entry>;
  __macInflight?: Map<string, Promise<unknown>>;
};

function getL1(): Map<string, L1Entry> {
  globalForRedis.__macL1 ??= new Map();
  return globalForRedis.__macL1;
}

function getInflight(): Map<string, Promise<unknown>> {
  globalForRedis.__macInflight ??= new Map();
  return globalForRedis.__macInflight;
}

export function l1Get<T>(key: string): T | null {
  const store = getL1();
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    store.delete(key);
    return null;
  }
  // Refresh LRU order
  store.delete(key);
  store.set(key, entry);
  return entry.value as T;
}

export function l1Set(key: string, value: unknown, ttlMs: number) {
  if (ttlMs <= 0) return;
  const store = getL1();
  if (store.has(key)) store.delete(key);
  else if (store.size >= L1_MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function l1Del(...keys: string[]) {
  const store = getL1();
  for (const k of keys) store.delete(k);
}

export function singleflight<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const inflight = getInflight();
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;
  const promise = loader().finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, promise);
  return promise;
}

function connect(): Promise<RedisClient | null> {
  const url = process.env.REDIS_URL;
  if (!url) return Promise.resolve(null);
  const client = createClient({
    url,
    socket: {
      connectTimeout: 800,
      reconnectStrategy: (retries) => Math.min(5000, 100 * Math.min(retries + 1, 50)),
    },
  });
  client.on("error", () => {});
  return client
    .connect()
    .then(() => {
      globalForRedis.__macRedisFailedAt = 0;
      return client;
    })
    .catch(() => {
      globalForRedis.__macRedisFailedAt = Date.now();
      globalForRedis.__macRedis = undefined;
      try {
        client.disconnect();
      } catch {}
      return null;
    });
}

export function redisClient() {
  if (!globalForRedis.__macRedis) {
    const failedAt = globalForRedis.__macRedisFailedAt || 0;
    if (failedAt && Date.now() - failedAt < 10_000) {
      return Promise.resolve(null);
    }
    globalForRedis.__macRedis = connect();
  }
  return globalForRedis.__macRedis;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = await redisClient();
  if (!client?.isReady) return null;
  try {
    const raw = await client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number) {
  const client = await redisClient();
  if (!client?.isReady) return;
  try {
    await client.set(key, JSON.stringify(value), { EX: Math.max(1, ttlSeconds) });
  } catch {}
}

export async function cacheDel(...keys: string[]) {
  if (!keys.length) return;
  l1Del(...keys);
  const client = await redisClient();
  if (!client?.isReady) return;
  try {
    await client.del(keys);
  } catch {}
}

/**
 * Two-tier cache (optional in-process L1 micro-cache + Redis) with singleflight
 * deduplication so concurrent misses execute `loader` only once.
 */
export async function cacheGetOrSet<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
  opts?: { l1TtlMs?: number; cacheNull?: boolean },
): Promise<T> {
  const l1TtlMs = opts?.l1TtlMs ?? 0;
  if (l1TtlMs > 0) {
    const hit = l1Get<T>(key);
    if (hit !== null) return hit;
  }

  return singleflight(`c:${key}`, async () => {
    if (l1TtlMs > 0) {
      const hit = l1Get<T>(key);
      if (hit !== null) return hit;
    }

    const fromRedis = await cacheGet<T>(key);
    if (fromRedis !== null) {
      if (l1TtlMs > 0) l1Set(key, fromRedis, l1TtlMs);
      return fromRedis;
    }

    const value = await loader();
    if (value !== null && value !== undefined) {
      if (l1TtlMs > 0) l1Set(key, value, l1TtlMs);
      await cacheSet(key, value, ttlSeconds);
    } else if (opts?.cacheNull) {
      if (l1TtlMs > 0) l1Set(key, value, l1TtlMs);
    }
    return value;
  });
}

export async function getHtmlVersion(): Promise<string> {
  const l1 = l1Get<string>(CACHE_KEYS.htmlVersion);
  if (l1 !== null) return l1;
  const client = await redisClient();
  if (!client?.isReady) return "0";
  try {
    const raw = (await client.get(CACHE_KEYS.htmlVersion)) || "0";
    l1Set(CACHE_KEYS.htmlVersion, raw, 3000);
    return raw;
  } catch {
    return "0";
  }
}

export async function withRedisLock<T>(key: string, ttlSeconds: number, task: () => Promise<T>, waitMs = 600_000): Promise<T> {
  const client = await redisClient();
  if (!client?.isReady) return task();
  const token = randomUUID();
  const deadline = Date.now() + waitMs;
  for (;;) {
    const acquired = await client.set(key, token, { NX: true, EX: Math.max(1, ttlSeconds) }).catch(() => false);
    if (acquired) break;
    if (Date.now() >= deadline) throw new Error("等待采集锁超时");
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  try {
    return await task();
  } finally {
    try {
      await client.eval(
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
        { keys: [key], arguments: [token] },
      );
    } catch {
      await client.del(key).catch(() => {});
    }
  }
}

export async function bumpPublicCacheVersion() {
  l1Del(CACHE_KEYS.htmlVersion);
  const client = await redisClient();
  if (!client?.isReady) return;
  try {
    const next = await client.incr(CACHE_KEYS.htmlVersion);
    l1Set(CACHE_KEYS.htmlVersion, String(next), 3000);
  } catch {}
}

export const CACHE_KEYS = {
  settings: "mac:cms:settings",
  extra: "mac:cms:extra",
  navTypes: "mac:cms:nav-types",
  allTypes: "mac:cms:all-types",
  adminPath: "mac:cms:admin-path",
  htmlVersion: "mac:cms:htmlver",
} as const;
