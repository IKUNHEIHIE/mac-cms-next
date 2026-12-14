import { cache } from "react";
import { prisma } from "./db";
import { getSettings, type Settings } from "./settings";
import { CACHE_KEYS, cacheGetOrSet, getHtmlVersion } from "./redis";
import { VOD_RANK_SELECT } from "./vodQuery";

export type SiteType = {
  typeId: number;
  typeName: string;
  typeEn: string;
  typePid: number;
  typeMid: number;
  typeExtend: string | null;
};

export type FullSiteType = SiteType & {
  typeSort: number;
  typeStatus: number;
  typeTitle: string | null;
  typeKey: string;
  typeDes: string;
};

export type CachedRankVod = {
  vodId: number;
  vodName: string;
  typeId: number;
};

/**
 * Load all `mac_type` rows once via L1 (10s) + Redis (1h) + singleflight so
 * category maps, child categories, and article categories never hit MariaDB per request.
 */
export async function getAllTypes(): Promise<FullSiteType[]> {
  return cacheGetOrSet<FullSiteType[]>(
    CACHE_KEYS.allTypes,
    3600,
    () =>
      prisma.type.findMany({
        orderBy: { typeSort: "asc" },
        select: {
          typeId: true,
          typeName: true,
          typeEn: true,
          typePid: true,
          typeMid: true,
          typeExtend: true,
          typeSort: true,
          typeStatus: true,
          typeTitle: true,
          typeKey: true,
          typeDes: true,
        },
      }),
    { l1TtlMs: 10_000 },
  );
}

export async function getTypeNameMap(mid?: number): Promise<Map<number, string>> {
  const all = await getAllTypes();
  const map = new Map<number, string>();
  for (const t of all) {
    if (mid === undefined || t.typeMid === mid) {
      map.set(t.typeId, t.typeName);
    }
  }
  return map;
}

export async function getChildVodTypes(parentId: number): Promise<FullSiteType[]> {
  if (parentId <= 0) return [];
  const all = await getAllTypes();
  return all.filter((t) => t.typePid === parentId && t.typeStatus === 1 && t.typeMid === 1);
}

export async function getActiveArtTypes(): Promise<FullSiteType[]> {
  const all = await getAllTypes();
  return all.filter((t) => t.typeStatus === 1 && t.typeMid === 2);
}

export async function getTypeById(typeId: number): Promise<FullSiteType | null> {
  if (typeId <= 0) return null;
  const all = await getAllTypes();
  return all.find((t) => t.typeId === typeId) ?? null;
}

/**
 * Cached top-10 VOD ranking shared across detail, play, search, and article sidebars.
 */
export async function getCachedRankVods(period: "week" | "all", take = 10): Promise<CachedRankVod[]> {
  const version = await getHtmlVersion();
  const key = `mac:cms:rank-side:${version}:${period}:${take}`;
  return cacheGetOrSet<CachedRankVod[]>(
    key,
    180,
    () =>
      prisma.vod.findMany({
        where: { vodStatus: 1 },
        orderBy: period === "week" ? [{ vodHitsWeek: "desc" }, { vodTime: "desc" }] : { vodHits: "desc" },
        take,
        select: VOD_RANK_SELECT,
      }),
    { l1TtlMs: 15_000 },
  );
}

async function loadSiteContext(): Promise<{
  settings: Settings;
  types: SiteType[];
  navTypes: SiteType[];
}> {
  const [settings, all] = await Promise.all([getSettings(), getAllTypes()]);
  const types: SiteType[] = all
    .filter((t) => t.typeStatus === 1 && t.typeMid === 1 && t.typePid === 0)
    .map((t) => ({
      typeId: t.typeId,
      typeName: t.typeName,
      typeEn: t.typeEn,
      typePid: t.typePid,
      typeMid: t.typeMid,
      typeExtend: t.typeExtend,
    }));
  const ids = settings.theme.navIds || [];
  const picked = ids.length ? ids.map((id) => types.find((t) => t.typeId === id)).filter(Boolean) : [];
  const navTypes = (picked.length ? picked : types.slice(0, 7)) as SiteType[];
  return { settings, types, navTypes };
}

export const getSiteContext = cache(loadSiteContext);

export function typeFilters(typeExtend: string | null): { class: string[]; area: string[]; year: string[]; lang: string[] } {
  try {
    const o = JSON.parse(typeExtend || "{}");
    const toArr = (v: unknown) =>
      Array.isArray(v) ? v.map(String) : typeof v === "string" && v ? v.split(",") : [];
    return { class: toArr(o.class), area: toArr(o.area), year: toArr(o.year), lang: toArr(o.lang) };
  } catch {
    return { class: [], area: [], year: [], lang: [] };
  }
}

export function pageParam(raw: string | string[] | undefined, fallback = 1) {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}
