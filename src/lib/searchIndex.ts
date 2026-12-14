import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { prisma } from "./db";
import { cacheGetOrSet, getHtmlVersion, withRedisLock } from "./redis";

const HAY_SQL = Prisma.sql`LOWER(CONCAT_WS(CHAR(1), COALESCE(vod_name,''), COALESCE(vod_actor,''), COALESCE(vod_director,''), COALESCE(vod_blurb,'')))`;
const META_SQL = Prisma.sql`LOWER(CONCAT_WS(CHAR(1), COALESCE(vod_class,''), COALESCE(vod_area,''), COALESCE(vod_year,'')))`;

/** Cap search count scans so broad keywords stop scanning early instead of counting all 280k+ rows. */
export const SEARCH_COUNT_CAP = 1000;

export async function syncVodSearchIds(ids: number[]) {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id) && id > 0))];
  if (!unique.length) return;
  await prisma.$executeRaw(
    Prisma.sql`INSERT INTO mac_vod_search_idx (vod_id, vod_status, vod_time, hay, meta)
      SELECT vod_id, vod_status, vod_time, ${HAY_SQL}, ${META_SQL}
      FROM mac_vod WHERE vod_id IN (${Prisma.join(unique)})
      ON DUPLICATE KEY UPDATE vod_status=VALUES(vod_status), vod_time=VALUES(vod_time), hay=VALUES(hay), meta=VALUES(meta)`,
  );
}

export async function removeVodSearchIds(ids: number[]) {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id) && id > 0))];
  if (!unique.length) return;
  await prisma.$executeRaw(Prisma.sql`DELETE FROM mac_vod_search_idx WHERE vod_id IN (${Prisma.join(unique)})`);
}

export async function rebuildVodSearchIndex() {
  return withRedisLock("mac:cms:search-rebuild-lock", 600, async () => {
    await prisma.$executeRaw`DELETE FROM mac_vod_search_idx`;
    await prisma.$executeRaw`INSERT INTO mac_vod_search_idx (vod_id, vod_status, vod_time, hay, meta)
      SELECT vod_id, vod_status, vod_time,
        LOWER(CONCAT_WS(CHAR(1), COALESCE(vod_name,''), COALESCE(vod_actor,''), COALESCE(vod_director,''), COALESCE(vod_blurb,''))),
        LOWER(CONCAT_WS(CHAR(1), COALESCE(vod_class,''), COALESCE(vod_area,''), COALESCE(vod_year,'')))
      FROM mac_vod`;
  });
}

// MariaDB has no MySQL ngram parser; LIKE keeps search portable across both servers.
export async function searchActorVodIds(name: string, take: number): Promise<number[]> {
  const q = name.trim().toLowerCase();
  if (!q) return [];
  const version = await getHtmlVersion();
  const digest = createHash("sha1").update(`${q}|${take}`).digest("hex");
  return cacheGetOrSet<number[]>(
    `mac:cms:search:actor:${version}:${digest}`,
    300,
    async () => {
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
}

function like(value: string) {
  return `%${value.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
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
  const q = wd.trim().toLowerCase();
  const k = klass?.trim().toLowerCase() || "";
  const a = area?.trim().toLowerCase() || "";
  const y = year?.trim().toLowerCase() || "";

  const conditions: Prisma.Sql[] = [Prisma.sql`vod_status = 1`];
  if (q) conditions.push(Prisma.sql`hay LIKE ${like(q)}`);
  if (k) conditions.push(Prisma.sql`meta LIKE ${like(k)}`);
  if (a) conditions.push(Prisma.sql`meta LIKE ${like(a)}`);
  if (y) conditions.push(Prisma.sql`meta LIKE ${like(y)}`);
  const where = Prisma.join(conditions, " AND ");

  const version = await getHtmlVersion();
  const filterKey = JSON.stringify([q, k, a, y]);
  const filterDigest = createHash("sha1").update(filterKey).digest("hex");
  const pageDigest = createHash("sha1").update(`${filterKey}|${skip}|${take}`).digest("hex");

  const idsKey = `mac:cms:search:ids:${version}:${pageDigest}`;
  const cntKey = `mac:cms:search:cnt:${version}:${filterDigest}`;

  // Fetch page IDs first (singleflight + cached). When first page returns fewer rows than `take`,
  // we already know the exact total and completely skip the second COUNT(*) table scan!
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
