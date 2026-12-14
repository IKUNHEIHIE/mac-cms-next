import { prisma } from "./db";
import { redisClient } from "./redis";

const VOD_HITS_KEY = "mac:cms:hits:vod";
const ART_HITS_KEY = "mac:cms:hits:art";
const FLUSH_INTERVAL_MS = 60_000;

const globalForHits = globalThis as unknown as {
  __macMemVodHits?: Map<number, number>;
  __macMemArtHits?: Map<number, number>;
  __macHitsTimer?: ReturnType<typeof setInterval>;
  __macHitsFlushing?: boolean;
};

function memVodHits() {
  globalForHits.__macMemVodHits ??= new Map();
  return globalForHits.__macMemVodHits;
}

function memArtHits() {
  globalForHits.__macMemArtHits ??= new Map();
  return globalForHits.__macMemArtHits;
}

function ensureFlushTimer() {
  if (globalForHits.__macHitsTimer) return;
  const timer = setInterval(() => {
    void flushPendingHits().catch(() => {});
  }, FLUSH_INTERVAL_MS);
  timer.unref?.();
  globalForHits.__macHitsTimer = timer;
}

/**
 * Record a VOD play hit asynchronously into Redis (or in-memory buffer when Redis is down)
 * to avoid per-request MariaDB row locks; flushed in batches every 60s.
 */
export async function recordVodHit(vodId: number): Promise<void> {
  if (!Number.isInteger(vodId) || vodId <= 0) return;
  ensureFlushTimer();
  const client = await redisClient();
  if (client?.isReady) {
    try {
      await client.hIncrBy(VOD_HITS_KEY, String(vodId), 1);
      return;
    } catch {}
  }
  const map = memVodHits();
  map.set(vodId, (map.get(vodId) ?? 0) + 1);
}

/**
 * Record an article view hit asynchronously into Redis (or in-memory buffer),
 * flushed in batches every 60s.
 */
export async function recordArtHit(artId: number): Promise<void> {
  if (!Number.isInteger(artId) || artId <= 0) return;
  ensureFlushTimer();
  const client = await redisClient();
  if (client?.isReady) {
    try {
      await client.hIncrBy(ART_HITS_KEY, String(artId), 1);
      return;
    } catch {}
  }
  const map = memArtHits();
  map.set(artId, (map.get(artId) ?? 0) + 1);
}

const POP_HASH_LUA = `
local entries = redis.call('HGETALL', KEYS[1])
if #entries > 0 then
  redis.call('DEL', KEYS[1])
end
return entries
`;

async function drainHash(redisKey: string, memMap: Map<number, number>): Promise<Map<number, number>> {
  const merged = new Map<number, number>();
  if (memMap.size > 0) {
    for (const [id, delta] of memMap.entries()) {
      if (delta > 0) merged.set(id, (merged.get(id) ?? 0) + delta);
    }
    memMap.clear();
  }

  const client = await redisClient();
  if (client?.isReady) {
    try {
      const raw = (await client.eval(POP_HASH_LUA, { keys: [redisKey] })) as string[];
      if (Array.isArray(raw)) {
        for (let i = 0; i + 1 < raw.length; i += 2) {
          const id = Number(raw[i]);
          const delta = Number(raw[i + 1]);
          if (Number.isInteger(id) && id > 0 && Number.isFinite(delta) && delta > 0) {
            merged.set(id, (merged.get(id) ?? 0) + Math.floor(delta));
          }
        }
      }
    } catch {}
  }
  return merged;
}

async function runWithConcurrency<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const item = items[cursor++];
        await fn(item);
      }
    }),
  );
}

/** Flush buffered VOD and article hit counts to MariaDB in small concurrent batches. */
export async function flushPendingHits(): Promise<{ vods: number; arts: number }> {
  if (globalForHits.__macHitsFlushing) return { vods: 0, arts: 0 };
  globalForHits.__macHitsFlushing = true;
  try {
    const [vodBatch, artBatch] = await Promise.all([
      drainHash(VOD_HITS_KEY, memVodHits()),
      drainHash(ART_HITS_KEY, memArtHits()),
    ]);

    const now = Math.floor(Date.now() / 1000);
    if (vodBatch.size > 0) {
      await runWithConcurrency([...vodBatch.entries()], 4, async ([vodId, delta]) => {
        await prisma.vod
          .update({
            where: { vodId },
            data: {
              vodHits: { increment: delta },
              vodHitsDay: { increment: delta },
              vodHitsWeek: { increment: delta },
              vodHitsMonth: { increment: delta },
              vodTimeHits: now,
            },
          })
          .catch(() => {});
      });
    }

    if (artBatch.size > 0) {
      await runWithConcurrency([...artBatch.entries()], 4, async ([artId, delta]) => {
        await prisma.art
          .update({
            where: { artId },
            data: { artHits: { increment: delta } },
          })
          .catch(() => {});
      });
    }

    return { vods: vodBatch.size, arts: artBatch.size };
  } finally {
    globalForHits.__macHitsFlushing = false;
  }
}
