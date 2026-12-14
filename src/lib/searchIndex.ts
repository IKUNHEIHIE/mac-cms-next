import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { prisma } from "./db";
import {
  TAG_KIND,
  extractBigramCodes,
  extractVodBigrams,
  extractVodTags,
  normalizeText,
  type TagKind,
} from "./ngram";
import {
  bumpPublicCacheVersion,
  cacheGetOrSet,
  getHtmlVersion,
  l1Del,
  l1Get,
  l1Set,
  withRedisLock,
} from "./redis";

const HAY_SQL = Prisma.sql`LOWER(CONCAT_WS(CHAR(1), COALESCE(vod_name,''), COALESCE(vod_sub,''), COALESCE(vod_actor,''), COALESCE(vod_director,''), COALESCE(vod_blurb,'')))`;
const META_SQL = Prisma.sql`LOWER(CONCAT_WS(CHAR(1), COALESCE(vod_class,''), COALESCE(vod_area,''), COALESCE(vod_year,'')))`;

/** Cap search count scans so broad keywords stop scanning early instead of counting all 280k+ rows. */
export const SEARCH_COUNT_CAP = 1000;

const NGRAM_READY_KEY = "mac:cms:l1:ngram-ready";
const TAG_READY_KEY = "mac:cms:l1:tag-ready";

type VodIndexSourceRow = {
  vodId: number;
  vodStatus: number;
  typeId: number;
  typeId1: number;
  vodTime: number;
  vodHits: number;
  vodScore: number;
  vodYear: string;
  vodLetter: string;
  vodName: string;
  vodSub: string;
  vodActor: string;
  vodDirector: string;
  vodClass: string;
  vodArea: string;
  vodLang: string;
};

const VOD_INDEX_SELECT = {
  vodId: true,
  vodStatus: true,
  typeId: true,
  typeId1: true,
  vodTime: true,
  vodHits: true,
  vodScore: true,
  vodYear: true,
  vodLetter: true,
  vodName: true,
  vodSub: true,
  vodActor: true,
  vodDirector: true,
  vodClass: true,
  vodArea: true,
  vodLang: true,
} satisfies Prisma.VodSelect;

function ngramTableDdl(tableName: string, mode: "full" | "staging" = "full") {
  if (mode === "staging") {
    return `CREATE TABLE IF NOT EXISTS ${tableName} (
      gram BIGINT UNSIGNED NOT NULL,
      vod_time INT NOT NULL DEFAULT 0,
      vod_id INT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;
  }
  return `CREATE TABLE IF NOT EXISTS ${tableName} (
    gram BIGINT UNSIGNED NOT NULL,
    vod_time INT NOT NULL DEFAULT 0,
    vod_id INT NOT NULL,
    PRIMARY KEY (gram, vod_time, vod_id),
    KEY idx_vod_id (vod_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;
}

function tagTableDdl(tableName: string, mode: "full" | "staging" = "full") {
  if (mode === "staging") {
    return `CREATE TABLE IF NOT EXISTS ${tableName} (
      kind TINYINT NOT NULL,
      tag VARCHAR(32) NOT NULL,
      type_id_1 INT NOT NULL DEFAULT 0,
      type_id INT NOT NULL DEFAULT 0,
      vod_year VARCHAR(16) NOT NULL DEFAULT '',
      vod_letter CHAR(1) NOT NULL DEFAULT '',
      vod_time INT NOT NULL DEFAULT 0,
      vod_hits INT NOT NULL DEFAULT 0,
      vod_score DECIMAL(3,1) NOT NULL DEFAULT 0.0,
      vod_id INT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  }
  return `CREATE TABLE IF NOT EXISTS ${tableName} (
    kind TINYINT NOT NULL,
    tag VARCHAR(32) NOT NULL,
    type_id_1 INT NOT NULL DEFAULT 0,
    type_id INT NOT NULL DEFAULT 0,
    vod_year VARCHAR(16) NOT NULL DEFAULT '',
    vod_letter CHAR(1) NOT NULL DEFAULT '',
    vod_time INT NOT NULL DEFAULT 0,
    vod_hits INT NOT NULL DEFAULT 0,
    vod_score DECIMAL(3,1) NOT NULL DEFAULT 0.0,
    vod_id INT NOT NULL,
    PRIMARY KEY (kind, tag, vod_id),
    KEY idx_tag_t1_time (kind, tag, type_id_1, vod_time, vod_id),
    KEY idx_tag_t_time (kind, tag, type_id, vod_time, vod_id),
    KEY idx_tag_time (kind, tag, vod_time, vod_id),
    KEY idx_tag_t1_hits (kind, tag, type_id_1, vod_hits, vod_id),
    KEY idx_tag_t1_score (kind, tag, type_id_1, vod_score, vod_id),
    KEY idx_vod_id (vod_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
}

export async function ensureVodSearchIndex() {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS mac_vod_search_idx (
    vod_id INT NOT NULL,
    vod_status INT NOT NULL DEFAULT 0,
    vod_time INT NOT NULL DEFAULT 0,
    hay MEDIUMTEXT NOT NULL,
    meta VARCHAR(1024) NOT NULL DEFAULT '',
    PRIMARY KEY (vod_id),
    KEY mac_vod_search_idx_status_time (vod_status, vod_time)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await prisma.$executeRawUnsafe(ngramTableDdl("mac_vod_ngram", "full"));
  await prisma.$executeRawUnsafe(tagTableDdl("mac_vod_tag", "full"));
}

async function insertNgramBatch(tableName: string, rows: VodIndexSourceRow[], useIgnore = true) {
  const tuples: string[] = [];
  for (const v of rows) {
    if (v.vodStatus !== 1) continue;
    const vodId = Math.trunc(v.vodId);
    const vodTime = Math.trunc(v.vodTime || 0);
    const grams = extractVodBigrams(v, 32);
    for (const g of grams) {
      tuples.push(`(${g.toString()},${vodTime},${vodId})`);
    }
  }
  const CHUNK = 8000;
  const verb = useIgnore ? "INSERT IGNORE INTO" : "INSERT INTO";
  for (let i = 0; i < tuples.length; i += CHUNK) {
    const slice = tuples.slice(i, i + CHUNK).join(",");
    await prisma.$executeRawUnsafe(
      `${verb} ${tableName} (gram, vod_time, vod_id) VALUES ${slice}`,
    );
  }
}

async function insertTagBatch(tableName: string, rows: VodIndexSourceRow[], useIgnore = true) {
  type TagRow = {
    kind: TagKind;
    tag: string;
    typeId1: number;
    typeId: number;
    vodYear: string;
    vodLetter: string;
    vodTime: number;
    vodHits: number;
    vodScore: number;
    vodId: number;
  };
  const items: TagRow[] = [];
  for (const v of rows) {
    if (v.vodStatus !== 1) continue;
    const tags = extractVodTags(v);
    const vodYear = (v.vodYear || "").trim().slice(0, 16);
    const vodLetter = (v.vodLetter || "").trim().toUpperCase().slice(0, 1);
    const vodScore = Number.isFinite(v.vodScore) ? Math.max(0, Math.min(99.9, Number(v.vodScore))) : 0;
    for (const t of tags) {
      items.push({
        kind: t.kind,
        tag: t.tag,
        typeId1: v.typeId1 || 0,
        typeId: v.typeId || 0,
        vodYear,
        vodLetter,
        vodTime: v.vodTime || 0,
        vodHits: v.vodHits || 0,
        vodScore,
        vodId: v.vodId,
      });
    }
  }
  const CHUNK = 1000;
  const tableRef = Prisma.raw(tableName);
  const verb = Prisma.raw(useIgnore ? "INSERT IGNORE INTO" : "INSERT INTO");
  for (let i = 0; i < items.length; i += CHUNK) {
    const slice = items.slice(i, i + CHUNK);
    const values = Prisma.join(
      slice.map(
        (r) =>
          Prisma.sql`(${r.kind}, ${r.tag}, ${r.typeId1}, ${r.typeId}, ${r.vodYear}, ${r.vodLetter}, ${r.vodTime}, ${r.vodHits}, ${r.vodScore}, ${r.vodId})`,
      ),
    );
    await prisma.$executeRaw(
      Prisma.sql`${verb} ${tableRef} (kind, tag, type_id_1, type_id, vod_year, vod_letter, vod_time, vod_hits, vod_score, vod_id) VALUES ${values}`,
    );
  }
}

export async function syncVodSearchIds(ids: number[]) {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id) && id > 0))];
  if (!unique.length) return;
  await prisma.$executeRaw(
    Prisma.sql`INSERT INTO mac_vod_search_idx (vod_id, vod_status, vod_time, hay, meta)
      SELECT vod_id, vod_status, vod_time, ${HAY_SQL}, ${META_SQL}
      FROM mac_vod WHERE vod_id IN (${Prisma.join(unique)})
      ON DUPLICATE KEY UPDATE vod_status=VALUES(vod_status), vod_time=VALUES(vod_time), hay=VALUES(hay), meta=VALUES(meta)`,
  );
  // Incrementally keep mac_vod_ngram and mac_vod_tag in sync (best-effort if tables exist)
  try {
    await Promise.all([
      prisma.$executeRaw(Prisma.sql`DELETE FROM mac_vod_ngram WHERE vod_id IN (${Prisma.join(unique)})`),
      prisma.$executeRaw(Prisma.sql`DELETE FROM mac_vod_tag WHERE vod_id IN (${Prisma.join(unique)})`),
    ]);
    const rows = await prisma.vod.findMany({
      where: { vodId: { in: unique }, vodStatus: 1 },
      select: VOD_INDEX_SELECT,
    });
    if (rows.length > 0) {
      await Promise.all([
        insertNgramBatch("mac_vod_ngram", rows),
        insertTagBatch("mac_vod_tag", rows),
      ]);
    }
  } catch {}
}

export async function removeVodSearchIds(ids: number[]) {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id) && id > 0))];
  if (!unique.length) return;
  await prisma.$executeRaw(Prisma.sql`DELETE FROM mac_vod_search_idx WHERE vod_id IN (${Prisma.join(unique)})`);
  await Promise.all([
    prisma.$executeRaw(Prisma.sql`DELETE FROM mac_vod_ngram WHERE vod_id IN (${Prisma.join(unique)})`).catch(() => {}),
    prisma.$executeRaw(Prisma.sql`DELETE FROM mac_vod_tag WHERE vod_id IN (${Prisma.join(unique)})`).catch(() => {}),
  ]);
}

/**
 * Zero-downtime, low-memory batched rebuild of `mac_vod_search_idx`, `mac_vod_ngram`,
 * and `mac_vod_tag`. Builds into staging tables and atomically swaps via `RENAME TABLE`.
 */
export async function rebuildVodSearchIndex(onProgress?: (processed: number) => void) {
  return withRedisLock("mac:cms:search-rebuild-lock", 900, async () => {
    await ensureVodSearchIndex();

    // 1) Rebuild compact fallback table mac_vod_search_idx via TRUNCATE (zero undo log)
    await prisma.$executeRawUnsafe("TRUNCATE TABLE mac_vod_search_idx");
    await prisma.$executeRaw`INSERT INTO mac_vod_search_idx (vod_id, vod_status, vod_time, hay, meta)
      SELECT vod_id, vod_status, vod_time,
        LOWER(CONCAT_WS(CHAR(1), COALESCE(vod_name,''), COALESCE(vod_sub,''), COALESCE(vod_actor,''), COALESCE(vod_director,''), COALESCE(vod_blurb,''))),
        LOWER(CONCAT_WS(CHAR(1), COALESCE(vod_class,''), COALESCE(vod_area,''), COALESCE(vod_year,'')))
      FROM mac_vod`;

    // 2) Create indexless staging tables for 100% sequential append bulk load
    await prisma.$executeRawUnsafe("DROP TABLE IF EXISTS mac_vod_ngram_new, mac_vod_ngram_old, mac_vod_tag_new, mac_vod_tag_old");
    await prisma.$executeRawUnsafe(ngramTableDdl("mac_vod_ngram_new", "staging"));
    await prisma.$executeRawUnsafe(tagTableDdl("mac_vod_tag_new", "staging"));

    const BATCH_SIZE = 3000;
    let lastId = 0;
    let processed = 0;
    for (;;) {
      const batch = await prisma.vod.findMany({
        where: { vodId: { gt: lastId }, vodStatus: 1 },
        orderBy: { vodId: "asc" },
        take: BATCH_SIZE,
        select: VOD_INDEX_SELECT,
      });
      if (batch.length === 0) break;
      lastId = batch[batch.length - 1].vodId;
      await insertNgramBatch("mac_vod_ngram_new", batch, false);
      await insertTagBatch("mac_vod_tag_new", batch, false);
      processed += batch.length;
      onProgress?.(processed);
    }

    // 3) Build clustered PK + secondary indexes one-by-one so small-RAM hosts never double-allocate sort buffers
    await prisma.$executeRawUnsafe(
      "ALTER TABLE mac_vod_ngram_new ADD PRIMARY KEY (gram, vod_time, vod_id)",
    );
    await prisma.$executeRawUnsafe(
      "ALTER TABLE mac_vod_ngram_new ADD KEY idx_vod_id (vod_id)",
    );
    await prisma.$executeRawUnsafe(
      "ALTER TABLE mac_vod_tag_new ADD PRIMARY KEY (kind, tag, vod_id)",
    );
    await prisma.$executeRawUnsafe(`ALTER TABLE mac_vod_tag_new
      ADD KEY idx_tag_t1_time (kind, tag, type_id_1, vod_time, vod_id),
      ADD KEY idx_tag_t_time (kind, tag, type_id, vod_time, vod_id)`);
    await prisma.$executeRawUnsafe(`ALTER TABLE mac_vod_tag_new
      ADD KEY idx_tag_time (kind, tag, vod_time, vod_id),
      ADD KEY idx_tag_t1_hits (kind, tag, type_id_1, vod_hits, vod_id),
      ADD KEY idx_tag_t1_score (kind, tag, type_id_1, vod_score, vod_id),
      ADD KEY idx_vod_id (vod_id)`);

    // 4) Atomic table swap -> zero search downtime during rebuild
    await prisma.$executeRawUnsafe(
      "RENAME TABLE mac_vod_ngram TO mac_vod_ngram_old, mac_vod_ngram_new TO mac_vod_ngram",
    );
    await prisma.$executeRawUnsafe(
      "RENAME TABLE mac_vod_tag TO mac_vod_tag_old, mac_vod_tag_new TO mac_vod_tag",
    );
    await prisma.$executeRawUnsafe("DROP TABLE IF EXISTS mac_vod_ngram_old, mac_vod_tag_old");

    l1Del(NGRAM_READY_KEY, TAG_READY_KEY);
    await bumpPublicCacheVersion();
  });
}

async function isNgramReady(): Promise<boolean> {
  const cached = l1Get<boolean>(NGRAM_READY_KEY);
  if (cached !== null) return cached;
  try {
    const rows = await prisma.$queryRaw<{ ok: number }[]>`SELECT 1 AS ok FROM mac_vod_ngram LIMIT 1`;
    const ready = rows.length > 0;
    l1Set(NGRAM_READY_KEY, ready, 30_000);
    return ready;
  } catch {
    l1Set(NGRAM_READY_KEY, false, 30_000);
    return false;
  }
}

export async function isTagIndexReady(): Promise<boolean> {
  const cached = l1Get<boolean>(TAG_READY_KEY);
  if (cached !== null) return cached;
  try {
    const rows = await prisma.$queryRaw<{ ok: number }[]>`SELECT 1 AS ok FROM mac_vod_tag LIMIT 1`;
    const ready = rows.length > 0;
    l1Set(TAG_READY_KEY, ready, 30_000);
    return ready;
  } catch {
    l1Set(TAG_READY_KEY, false, 30_000);
    return false;
  }
}

function like(value: string) {
  return `%${value.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}

/**
 * Probe up to 6 query bigrams in a single round-trip and sort them rarest-first.
 * Returns `null` immediately if ANY bigram has 0 postings (guaranteed 0 matches).
 */
async function orderBigramsBySelectivity(grams: number[]): Promise<number[] | null> {
  const sample = grams.slice(0, 6);
  if (sample.length <= 1) return sample;
  const unions = Prisma.join(
    sample.map((g, idx) => {
      const lit = Prisma.raw(g.toString());
      const idxLit = Prisma.raw(String(idx));
      return Prisma.sql`SELECT ${idxLit} AS idx, COUNT(*) AS c FROM (SELECT 1 FROM mac_vod_ngram WHERE gram = ${lit} LIMIT 500) t`;
    }),
    " UNION ALL ",
  );
  const rows = await prisma.$queryRaw<{ idx: number | bigint; c: number | bigint }[]>(unions);
  const counts = new Map<number, number>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const c = Number(r.c ?? 0);
    if (c === 0) return null;
    const rawIdx = Number(r.idx);
    const key = Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < sample.length ? rawIdx : i;
    counts.set(key, c);
  }
  return sample
    .map((g, idx) => ({ g, c: counts.get(idx) ?? 500 }))
    .sort((a, b) => a.c - b.c)
    .map((x) => x.g);
}

// Fast 2-gram inverted actor lookup with automatic fallback to LIKE
export async function searchActorVodIds(name: string, take: number): Promise<number[]> {
  const q = normalizeText(name);
  if (!q) return [];
  const version = await getHtmlVersion();
  const digest = createHash("sha1").update(`${q}|${take}`).digest("hex");
  return cacheGetOrSet<number[]>(
    `mac:cms:search:actor:${version}:${digest}`,
    300,
    async () => {
      const grams = extractBigramCodes(q, 6);
      if (grams.length > 0 && (await isNgramReady())) {
        const ordered = await orderBigramsBySelectivity(grams);
        if (!ordered) return [];
        const g0 = Prisma.raw(ordered[0].toString());
        const existsParts = ordered.slice(1, 5).map((g) => {
          const lit = Prisma.raw(g.toString());
          return Prisma.sql`EXISTS (SELECT 1 FROM mac_vod_ngram gx WHERE gx.gram = ${lit} AND gx.vod_time = g0.vod_time AND gx.vod_id = g0.vod_id)`;
        });
        const conds: Prisma.Sql[] = [
          Prisma.sql`g0.gram = ${g0}`,
          ...existsParts,
          Prisma.sql`v.vod_status = 1`,
          Prisma.sql`v.vod_actor LIKE ${like(q)}`,
        ];
        const rows = await prisma.$queryRaw<{ vod_id: number }[]>(
          Prisma.sql`SELECT g0.vod_id FROM mac_vod_ngram g0
            JOIN mac_vod v ON v.vod_id = g0.vod_id
            WHERE ${Prisma.join(conds, " AND ")}
            ORDER BY g0.vod_time DESC, g0.vod_id DESC
            LIMIT ${take}`,
        );
        return rows.map((r) => Number(r.vod_id));
      }

      const rows = await prisma.$queryRaw<{ vod_id: number }[]>(
        Prisma.sql`SELECT s.vod_id FROM mac_vod_search_idx s
          JOIN mac_vod v ON v.vod_id = s.vod_id
          WHERE s.vod_status = 1 AND s.hay LIKE ${like(q)}
            AND v.vod_actor LIKE ${like(q)}
          ORDER BY s.vod_time DESC LIMIT ${take}`,
      );
      return rows.map((r) => Number(r.vod_id));
    },
    { l1TtlMs: 10_000 },
  );
}

export async function searchVodIds({
  wd,
  klass,
  area,
  year,
  skip,
  take,
}: {
  wd: string;
  klass?: string;
  area?: string;
  year?: string;
  skip: number;
  take: number;
}): Promise<{ ids: number[]; total: number; capped?: boolean }> {
  const q = normalizeText(wd);
  const k = klass?.trim().toLowerCase() || "";
  const a = area?.trim().toLowerCase() || "";
  const y = year?.trim().toLowerCase() || "";

  const version = await getHtmlVersion();
  const filterKey = JSON.stringify([q, k, a, y]);
  const filterDigest = createHash("sha1").update(filterKey).digest("hex");
  const pageDigest = createHash("sha1").update(`${filterKey}|${skip}|${take}`).digest("hex");

  const idsKey = `mac:cms:search:ids:${version}:${pageDigest}`;
  const cntKey = `mac:cms:search:cnt:${version}:${filterDigest}`;

  // Fast Path: 2-gram inverted index lookup when `wd` yields >= 1 bigram and index is populated
  const grams = q ? extractBigramCodes(q, 6) : [];
  if (grams.length > 0 && (await isNgramReady())) {
    const ordered = await orderBigramsBySelectivity(grams);
    if (!ordered) {
      return { ids: [], total: 0, capped: false };
    }

    const g0 = Prisma.raw(ordered[0].toString());
    const hasMetaFilter = Boolean(k || a || y);
    const isPureSingleBigram = !hasMetaFilter && ordered.length === 1 && Array.from(q).length === 2;

    if (isPureSingleBigram) {
      // Pure PRIMARY KEY index-only scan on BIGINT — zero joins, zero LIKE!
      const ids = await cacheGetOrSet<number[]>(
        idsKey,
        300,
        async () => {
          const rows = await prisma.$queryRaw<{ vod_id: number }[]>(
            Prisma.sql`SELECT vod_id FROM mac_vod_ngram WHERE gram = ${g0} ORDER BY vod_time DESC, vod_id DESC LIMIT ${take} OFFSET ${skip}`,
          );
          return rows.map((r) => Number(r.vod_id));
        },
        { l1TtlMs: 10_000 },
      );

      if (skip === 0 && ids.length < take) {
        return { ids, total: ids.length, capped: false };
      }

      const total = await cacheGetOrSet<number>(
        cntKey,
        300,
        async () => {
          const rows = await prisma.$queryRaw<{ c: bigint }[]>(
            Prisma.sql`SELECT COUNT(*) AS c FROM (SELECT 1 FROM mac_vod_ngram WHERE gram = ${g0} LIMIT ${SEARCH_COUNT_CAP}) AS sub`,
          );
          return Number(rows[0]?.c || 0);
        },
        { l1TtlMs: 10_000 },
      );

      return { ids, total, capped: total >= SEARCH_COUNT_CAP };
    }

    // Multi-bigram or filtered query: drive from rarest bigram + exact 3-col PK EXISTS + verify substring
    const conds: Prisma.Sql[] = [Prisma.sql`g0.gram = ${g0}`];
    for (const g of ordered.slice(1, 5)) {
      const lit = Prisma.raw(g.toString());
      conds.push(
        Prisma.sql`EXISTS (SELECT 1 FROM mac_vod_ngram gx WHERE gx.gram = ${lit} AND gx.vod_time = g0.vod_time AND gx.vod_id = g0.vod_id)`,
      );
    }
    conds.push(Prisma.sql`s.vod_status = 1`);
    // Verify exact substring (or multi-word tokens) against compact hay
    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.length <= 1) {
      conds.push(Prisma.sql`s.hay LIKE ${like(q)}`);
    } else {
      for (const tok of tokens.slice(0, 4)) {
        conds.push(Prisma.sql`s.hay LIKE ${like(tok)}`);
      }
    }
    if (k) conds.push(Prisma.sql`s.meta LIKE ${like(k)}`);
    if (a) conds.push(Prisma.sql`s.meta LIKE ${like(a)}`);
    if (y) conds.push(Prisma.sql`s.meta LIKE ${like(y)}`);
    const whereSql = Prisma.join(conds, " AND ");

    const ids = await cacheGetOrSet<number[]>(
      idsKey,
      300,
      async () => {
        const rows = await prisma.$queryRaw<{ vod_id: number }[]>(
          Prisma.sql`SELECT g0.vod_id FROM mac_vod_ngram g0
            JOIN mac_vod_search_idx s ON s.vod_id = g0.vod_id
            WHERE ${whereSql}
            ORDER BY g0.vod_time DESC, g0.vod_id DESC
            LIMIT ${take} OFFSET ${skip}`,
        );
        return rows.map((r) => Number(r.vod_id));
      },
      { l1TtlMs: 10_000 },
    );

    if (skip === 0 && ids.length < take) {
      return { ids, total: ids.length, capped: false };
    }

    const total = await cacheGetOrSet<number>(
      cntKey,
      300,
      async () => {
        const rows = await prisma.$queryRaw<{ c: bigint }[]>(
          Prisma.sql`SELECT COUNT(*) AS c FROM (
            SELECT 1 FROM mac_vod_ngram g0
            JOIN mac_vod_search_idx s ON s.vod_id = g0.vod_id
            WHERE ${whereSql}
            LIMIT ${SEARCH_COUNT_CAP}
          ) AS sub`,
        );
        return Number(rows[0]?.c || 0);
      },
      { l1TtlMs: 10_000 },
    );

    return { ids, total, capped: total >= SEARCH_COUNT_CAP };
  }

  // Fallback Path: 1-char query, metadata-only search, or uninitialized ngram table
  const conditions: Prisma.Sql[] = [Prisma.sql`vod_status = 1`];
  if (q) conditions.push(Prisma.sql`hay LIKE ${like(q)}`);
  if (k) conditions.push(Prisma.sql`meta LIKE ${like(k)}`);
  if (a) conditions.push(Prisma.sql`meta LIKE ${like(a)}`);
  if (y) conditions.push(Prisma.sql`meta LIKE ${like(y)}`);
  const where = Prisma.join(conditions, " AND ");

  const ids = await cacheGetOrSet<number[]>(
    idsKey,
    300,
    async () => {
      const idRows = await prisma.$queryRaw<{ vod_id: number }[]>(
        Prisma.sql`SELECT vod_id FROM mac_vod_search_idx WHERE ${where} ORDER BY vod_time DESC LIMIT ${take} OFFSET ${skip}`,
      );
      return idRows.map((r) => Number(r.vod_id));
    },
    { l1TtlMs: 10_000 },
  );

  if (skip === 0 && ids.length < take) {
    return { ids, total: ids.length, capped: false };
  }

  const total = await cacheGetOrSet<number>(
    cntKey,
    300,
    async () => {
      const countRows = await prisma.$queryRaw<{ c: bigint }[]>(
        Prisma.sql`SELECT COUNT(*) AS c FROM (SELECT 1 FROM mac_vod_search_idx WHERE ${where} LIMIT ${SEARCH_COUNT_CAP}) AS sub`,
      );
      return Number(countRows[0]?.c || 0);
    },
    { l1TtlMs: 10_000 },
  );

  return { ids, total, capped: total >= SEARCH_COUNT_CAP };
}

/**
 * Indexed multi-dimensional tag query for `/vod/show` backed by `mac_vod_tag`.
 * Replaces `LIKE '%...%'` full-table scans on `vod_class` / `vod_area` / `vod_lang`
 * with B-Tree index scans. Returns `null` if no tag filter is active or tag table is not populated.
 */
export async function queryShowTagIds(params: {
  typeId: number;
  isParent: boolean;
  klass?: string;
  area?: string;
  year?: string;
  lang?: string;
  letter?: string;
  by: "time" | "hits" | "score";
  skip: number;
  take: number;
  version: string;
}): Promise<{ ids: number[]; total: number } | null> {
  const tags: { kind: TagKind; tag: string }[] = [];
  if (params.klass) tags.push({ kind: TAG_KIND.class, tag: params.klass.trim().slice(0, 32) });
  if (params.area) tags.push({ kind: TAG_KIND.area, tag: params.area.trim().slice(0, 32) });
  if (params.lang) tags.push({ kind: TAG_KIND.lang, tag: params.lang.trim().slice(0, 32) });
  if (tags.length === 0) return null;
  if (!(await isTagIndexReady())) return null;

  // Pick most selective tag when multiple tags are combined
  let ordered = tags;
  if (tags.length > 1) {
    const probes = Prisma.join(
      tags.map((t, idx) => {
        const idxLit = Prisma.raw(String(idx));
        const typeFilter =
          params.typeId > 0
            ? params.isParent
              ? Prisma.sql`AND type_id_1 = ${params.typeId}`
              : Prisma.sql`AND type_id = ${params.typeId}`
            : Prisma.empty;
        return Prisma.sql`SELECT ${idxLit} AS idx, COUNT(*) AS c FROM (SELECT 1 FROM mac_vod_tag WHERE kind = ${t.kind} AND tag = ${t.tag} ${typeFilter} LIMIT 500) p`;
      }),
      " UNION ALL ",
    );
    const rows = await prisma.$queryRaw<{ idx: number | bigint; c: number | bigint }[]>(probes);
    const counts = new Map<number, number>();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const c = Number(r.c ?? 0);
      if (c === 0) return { ids: [], total: 0 };
      const rawIdx = Number(r.idx);
      const key = Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < tags.length ? rawIdx : i;
      counts.set(key, c);
    }
    ordered = tags
      .map((t, idx) => ({ t, c: counts.get(idx) ?? 500 }))
      .sort((a, b) => a.c - b.c)
      .map((x) => x.t);
  }

  const primary = ordered[0];
  const conds: Prisma.Sql[] = [
    Prisma.sql`t0.kind = ${primary.kind}`,
    Prisma.sql`t0.tag = ${primary.tag}`,
  ];
  if (params.typeId > 0) {
    conds.push(
      params.isParent
        ? Prisma.sql`t0.type_id_1 = ${params.typeId}`
        : Prisma.sql`t0.type_id = ${params.typeId}`,
    );
  }
  if (params.year) conds.push(Prisma.sql`t0.vod_year = ${params.year}`);
  if (params.letter) conds.push(Prisma.sql`t0.vod_letter = ${params.letter}`);
  for (const extra of ordered.slice(1)) {
    conds.push(
      Prisma.sql`EXISTS (SELECT 1 FROM mac_vod_tag tx WHERE tx.kind = ${extra.kind} AND tx.tag = ${extra.tag} AND tx.vod_id = t0.vod_id)`,
    );
  }
  const whereSql = Prisma.join(conds, " AND ");
  const orderSql =
    params.by === "hits"
      ? Prisma.raw("t0.vod_hits DESC, t0.vod_id DESC")
      : params.by === "score"
        ? Prisma.raw("t0.vod_score DESC, t0.vod_id DESC")
        : Prisma.raw("t0.vod_time DESC, t0.vod_id DESC");

  const filterKey = JSON.stringify({
    t: params.typeId,
    p: params.isParent,
    c: params.klass || "",
    a: params.area || "",
    y: params.year || "",
    l: params.lang || "",
    lt: params.letter || "",
  });
  const filterDigest = createHash("sha1").update(filterKey).digest("hex");
  const pageDigest = createHash("sha1")
    .update(`${filterKey}|${params.by}|${params.skip}|${params.take}`)
    .digest("hex");

  const ids = await cacheGetOrSet<number[]>(
    `mac:cms:show:tids:${params.version}:${pageDigest}`,
    120,
    async () => {
      const rows = await prisma.$queryRaw<{ vod_id: number }[]>(
        Prisma.sql`SELECT t0.vod_id FROM mac_vod_tag t0 WHERE ${whereSql} ORDER BY ${orderSql} LIMIT ${params.take} OFFSET ${params.skip}`,
      );
      return rows.map((r) => Number(r.vod_id));
    },
    { l1TtlMs: 10_000 },
  );

  if (params.skip === 0 && ids.length < params.take) {
    return { ids, total: ids.length };
  }

  const total = await cacheGetOrSet<number>(
    `mac:cms:show:tcnt:${params.version}:${filterDigest}`,
    180,
    async () => {
      const rows = await prisma.$queryRaw<{ c: bigint }[]>(
        Prisma.sql`SELECT COUNT(*) AS c FROM mac_vod_tag t0 WHERE ${whereSql}`,
      );
      return Number(rows[0]?.c || 0);
    },
    { l1TtlMs: 10_000 },
  );

  return { ids, total };
}
