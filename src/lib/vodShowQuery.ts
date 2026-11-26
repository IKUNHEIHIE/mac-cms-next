export type ShowFilterKey = "by" | "class" | "area" | "year" | "lang" | "letter" | "page";

export type ShowSearchParams = Partial<Record<ShowFilterKey, string | string[] | undefined>>;

export type VodSearchQuery = {
  wd?: string | string[];
  page?: string | string[];
  class?: string | string[];
  area?: string | string[];
  year?: string | string[];
};

export type ShowFilterState = {
  by: "time" | "hits" | "score";
  class?: string;
  area?: string;
  year?: string;
  lang?: string;
  letter?: string;
  page: number;
};

export type ResolvedShowFilters = {
  class: string[];
  area: string[];
  year: string[];
  lang: string[];
  letter: string[];
};

const FILTER_KEY_SET = new Set<string>(["by", "class", "area", "year", "lang", "letter", "page"]);

const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

export const DEFAULT_SHOW_FILTERS: ResolvedShowFilters = {
  class: [
    "剧情",
    "喜剧",
    "爱情",
    "动作",
    "科幻",
    "悬疑",
    "惊悚",
    "犯罪",
    "奇幻",
    "冒险",
    "动画",
    "战争",
    "恐怖",
    "家庭",
    "古装",
    "真人秀",
    "纪录片",
  ],
  area: [
    "中国大陆",
    "香港",
    "台湾",
    "美国",
    "韩国",
    "日本",
    "英国",
    "法国",
    "泰国",
    "印度",
    "德国",
    "俄罗斯",
    "其他",
  ],
  year: [
    "2026",
    "2025",
    "2024",
    "2023",
    "2022",
    "2021",
    "2020",
    "2019",
    "2018",
    "2017",
    "2016",
    "2015",
  ],
  lang: ["普通话", "国语", "粤语", "英语", "日语", "韩语", "法语", "德语", "西班牙语"],
  letter: LETTERS,
};

export const MAX_INT32 = 2_147_483_647;

/** Strictly parse a positive signed 32-bit integer route/query ID (`1..2147483647`); returns `null` otherwise. */
export function parsePositiveId(raw: string | string[] | undefined): number | null {
  const s = firstQueryValue(raw);
  if (!s || !/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n > 0 && n <= MAX_INT32 ? n : null;
}

/** Return the first non-empty trimmed query param value from a string or multi-value array. */
export function firstQueryValue(raw: string | string[] | undefined): string {
  if (Array.isArray(raw)) {
    return raw.map((v) => v.trim()).find(Boolean) ?? "";
  }
  return raw?.trim() ?? "";
}

function normalizeFilterValue(key: string, raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (key === "page") {
    const p = parsePositiveId(trimmed);
    return p ? String(p) : null;
  }
  if (key === "letter") {
    const upper = trimmed.toUpperCase();
    return /^[A-Z]$/.test(upper) ? upper : null;
  }
  return trimmed;
}

/**
 * If any filter/sort/page param exists on `/vod/type/[id]`, return the corresponding
 * `/vod/show/[id]?...` redirect target; otherwise return `null` to stay on the channel page.
 */
export function buildTypeFilterRedirect(
  typeId: number,
  sp: Record<string, string | string[] | undefined>,
): string | null {
  if (!Number.isInteger(typeId) || typeId <= 0) return null;
  const qs = new URLSearchParams();
  for (const [k, raw] of Object.entries(sp)) {
    if (!FILTER_KEY_SET.has(k)) continue;
    const val = normalizeFilterValue(k, firstQueryValue(raw));
    if (val) qs.set(k, val);
  }
  const s = qs.toString();
  return s ? `/vod/show/${typeId}?${s}` : null;
}

/**
 * Build a `/vod/show/[id]` (or `/vod/show`) URL after toggling, setting, or clearing
 * a single filter key while resetting `page` whenever a non-page filter changes.
 */
export function buildShowUrl(
  typeId: number,
  current: Record<string, string | undefined>,
  key: string,
  value: string,
): string {
  const base = Number.isInteger(typeId) && typeId > 0 ? `/vod/show/${typeId}` : "/vod/show";
  const qs = new URLSearchParams();
  const isAllowedKey = FILTER_KEY_SET.has(key);
  const nextVal = isAllowedKey ? normalizeFilterValue(key, value) : null;
  const curVal = isAllowedKey ? normalizeFilterValue(key, current[key] ?? "") : null;
  const toggledOff = Boolean(nextVal && curVal && curVal === nextVal);
  let handledKey = false;

  for (const [k, raw] of Object.entries(current)) {
    if (!FILTER_KEY_SET.has(k)) continue;
    if (k === "page" && key !== "page") continue;
    if (k === key) {
      handledKey = true;
      if (!toggledOff && nextVal) qs.set(key, nextVal);
      continue;
    }
    const v = normalizeFilterValue(k, raw ?? "");
    if (v) qs.set(k, v);
  }

  if (!handledKey && isAllowedKey && !toggledOff && nextVal) {
    qs.set(key, nextVal);
  }

  const s = qs.toString();
  return s ? `${base}?${s}` : base;
}

function parseExtendArrays(typeExtend: string | null | undefined): {
  class: string[];
  area: string[];
  year: string[];
  lang: string[];
} {
  try {
    const o = JSON.parse(typeExtend || "{}") as Record<string, unknown>;
    const toArr = (v: unknown) => {
      const items = Array.isArray(v)
        ? v.map((x) => String(x))
        : typeof v === "string" && v
          ? v.split(",")
          : [];
      return items.map((s) => s.trim()).filter(Boolean);
    };
    return {
      class: toArr(o.class),
      area: toArr(o.area),
      year: toArr(o.year),
      lang: toArr(o.lang),
    };
  } catch {
    return { class: [], area: [], year: [], lang: [] };
  }
}

/**
 * Resolve filter pill options from `type.typeExtend`, falling back per-field to
 * `parentType.typeExtend` and then production-aligned `DEFAULT_SHOW_FILTERS`.
 */
export function resolveShowFilterOptions(
  typeExtend: string | null | undefined,
  parentTypeExtend?: string | null,
): ResolvedShowFilters {
  const own = parseExtendArrays(typeExtend);
  const parent = parseExtendArrays(parentTypeExtend);

  return {
    class: own.class.length
      ? own.class
      : parent.class.length
        ? parent.class
        : DEFAULT_SHOW_FILTERS.class,
    area: own.area.length
      ? own.area
      : parent.area.length
        ? parent.area
        : DEFAULT_SHOW_FILTERS.area,
    year: own.year.length
      ? own.year
      : parent.year.length
        ? parent.year
        : DEFAULT_SHOW_FILTERS.year,
    lang: own.lang.length
      ? own.lang
      : parent.lang.length
        ? parent.lang
        : DEFAULT_SHOW_FILTERS.lang,
    letter: DEFAULT_SHOW_FILTERS.letter,
  };
}

/** Normalize raw searchParams into typed filter state for `/vod/show` queries and UI. */
export function normalizeShowState(sp: Record<string, string | string[] | undefined>): ShowFilterState {
  const rawBy = firstQueryValue(sp.by);
  const by = rawBy === "hits" || rawBy === "score" ? rawBy : "time";
  const klass = firstQueryValue(sp.class) || undefined;
  const area = firstQueryValue(sp.area) || undefined;
  const year = firstQueryValue(sp.year) || undefined;
  const lang = firstQueryValue(sp.lang) || undefined;
  const letter = normalizeFilterValue("letter", firstQueryValue(sp.letter)) || undefined;
  const page = parsePositiveId(sp.page) ?? 1;

  return {
    by,
    class: klass,
    area,
    year,
    lang,
    letter,
    page,
  };
}

/** Split comma/slash/whitespace-separated metadata values into unique trimmed tags. */
export function splitVodTags(raw: string | null | undefined, max = 6): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,，/\s]+/)) {
    const tag = part.trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
    if (out.length >= max) break;
  }
  return out;
}

/** Build a `/vod/show/[typeId]?key=value` metadata tag URL. */
export function buildShowTagHref(
  typeId: number,
  key: "year" | "area" | "class" | "lang",
  value: string,
): string {
  const base = Number.isInteger(typeId) && typeId > 0 ? `/vod/show/${typeId}` : "/vod/show";
  return `${base}?${key}=${encodeURIComponent(value.trim())}`;
}

/** Parse `vodPlotName` / `vodPlotDetail` separated by `$$$` or newlines into aligned episode entries. */
export function parsePlotEpisodes(
  plotName: string | null | undefined,
  plotDetail: string | null | undefined,
): { name: string; detail: string }[] {
  const rawNames = (plotName || "").trim();
  const rawDetails = (plotDetail || "").trim();
  if (!rawNames && !rawDetails) return [];
  const sep = rawNames.includes("$$$") || rawDetails.includes("$$$") ? "$$$" : /\r?\n/;
  const names = rawNames
    ? rawNames
        .split(sep)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const details = rawDetails ? rawDetails.split(sep).map((s) => s.trim()) : [];
  const total = Math.max(names.length, details.length);
  return Array.from({ length: total }, (_, idx) => ({
    name: names[idx] || `第${idx + 1}集`,
    detail: details[idx] || "暂无剧情介绍",
  }));
}

/** Normalize raw `/vod/search` query params into safe scalar strings and positive page number. */
export function normalizeVodSearchParams(sp: VodSearchQuery): {
  wd: string;
  klass: string | undefined;
  area: string | undefined;
  year: string | undefined;
  page: number;
} {
  return {
    wd: firstQueryValue(sp.wd),
    klass: firstQueryValue(sp.class) || undefined,
    area: firstQueryValue(sp.area) || undefined,
    year: firstQueryValue(sp.year) || undefined,
    page: parsePositiveId(firstQueryValue(sp.page)) ?? 1,
  };
}
