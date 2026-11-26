import { safeHref } from "./maccms";
import { firstQueryValue, parsePositiveId } from "./vodShowQuery";

export const MAX_INT32 = 2_147_483_647;

export type RankPeriodKey = "all" | "day" | "week" | "month";

export type RankPeriodTab = {
  key: RankPeriodKey;
  label: string;
  field: "vodHits" | "vodHitsDay" | "vodHitsWeek" | "vodHitsMonth";
};

export const RANK_PERIOD_TABS: readonly RankPeriodTab[] = [
  { key: "all", label: "总榜", field: "vodHits" },
  { key: "day", label: "日榜", field: "vodHitsDay" },
  { key: "week", label: "周榜", field: "vodHitsWeek" },
  { key: "month", label: "月榜", field: "vodHitsMonth" },
];

export type MangaChapterItem = {
  name: string;
  url: string;
  valid: boolean;
};

export type MangaChapterGroup = {
  group: string;
  chapters: MangaChapterItem[];
};

/** Parse a positive signed 32-bit integer route/query ID (`1..2147483647`), returning `null` otherwise. */
export function parseInt32Id(raw: string | string[] | undefined): number | null {
  const n = parsePositiveId(raw);
  return n !== null && n <= MAX_INT32 ? n : null;
}

/** Normalize a pagination query param into a bounded positive page number (`1..maxPage`). */
export function parsePageQuery(raw: string | string[] | undefined, maxPage = 100_000): number {
  const n = parseInt32Id(firstQueryValue(raw));
  return n ? Math.min(n, maxPage) : 1;
}

/** Parse comma/whitespace-separated positive Int32 IDs while preserving order and deduplicating. */
export function parseTopicRelIds(raw: string | null | undefined, max = 60): number[] {
  if (!raw || max <= 0) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const part of raw.split(/[,，\s]+/)) {
    const id = parseInt32Id(part);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= max) break;
  }
  return out;
}

/** Parse `mangaChapterUrl` (supporting optional `$$$` groups and `#` chapters) with `safeHref()` validation. */
export function parseMangaChapters(
  chapterUrl: string | null | undefined,
  chapterFrom?: string | null | undefined,
): MangaChapterGroup[] {
  const raw = (chapterUrl || "").trim();
  if (!raw) return [];

  const froms = (chapterFrom || "")
    .split("$$$")
    .map((s) => s.trim())
    .filter(Boolean);
  const groups = raw.split("$$$");

  return groups
    .map((groupRaw, gIdx) => {
      const chapters = groupRaw
        .split("#")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((entry, idx) => {
          const sep = entry.indexOf("$");
          const name = sep > 0 ? entry.slice(0, sep).trim() : sep === 0 ? `第${idx + 1}话` : entry;
          const rawLink = sep >= 0 ? entry.slice(sep + 1).trim() : entry;
          const url = safeHref(rawLink, "");
          return { name: name || `第${idx + 1}话`, url, valid: Boolean(url) };
        });

      return {
        group: froms[gIdx] || (groups.length > 1 ? `线路 ${gIdx + 1}` : "默认章节"),
        chapters,
      };
    })
    .filter((g) => g.chapters.length > 0);
}

/** Return a clean hostname (or internal path) for safe external URLs, or `""` for unsafe/empty URLs. */
export function formatWebsiteHost(url: string | null | undefined): string {
  const safe = safeHref(url, "");
  if (!safe) return "";
  if (safe.startsWith("/")) return safe;
  try {
    return new URL(safe).hostname;
  } catch {
    return "";
  }
}

/** Normalize the `/label/rank?by=` query parameter to a valid period descriptor. */
export function normalizeRankPeriod(raw: string | string[] | undefined): RankPeriodTab {
  const key = firstQueryValue(raw);
  return RANK_PERIOD_TABS.find((t) => t.key === key) ?? RANK_PERIOD_TABS[0];
}

/** Build a canonical `/label/rank` URL from category ID (`0` = all) and period key. */
export function buildRankHref(typeId: number, by: RankPeriodKey): string {
  const qs = new URLSearchParams();
  if (by !== "all") qs.set("by", by);
  if (typeId > 0) qs.set("type", String(typeId));
  const query = qs.toString();
  return query ? `/label/rank?${query}` : "/label/rank";
}

/** Build an optional `/gbook?report=` prefill message safely capped at 255 characters. */
export function buildGbookReportPrefill(
  rawReport: string | string[] | undefined,
  vodName?: string | null,
): string {
  const report = firstQueryValue(rawReport);
  if (!report) return "";
  const vodId = parseInt32Id(report);
  let text: string;
  if (vodId) {
    const cleanName = vodName?.trim();
    text = cleanName
      ? `报错反馈：影片《${cleanName}》(ID ${vodId}) 无法播放，请检查修复。`
      : `报错反馈：影片 ID ${vodId} 无法播放，请检查修复。`;
  } else {
    text = `报错反馈：${report.slice(0, 180)}，请检查修复。`;
  }
  return text.slice(0, 255);
}
