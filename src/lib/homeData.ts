import type { Prisma } from "@prisma/client";
import type { BannerItem } from "../components/site/Banner";
import type { VodCardData } from "../components/site/VodCard";
import { prisma } from "./db";
import { vodDetailLink, vodLink, vodPlayLink, vodSubline } from "./maccms";
import type { Settings } from "./settings";
import { getTypeNameMap, type SiteType } from "./site";
import { VOD_BANNER_SELECT, VOD_RANK_SELECT, VOD_TOP_SELECT, slimVodCard, typeVodWhere, vodCardSelect } from "./vodQuery";

export type HomeDb = {
  vod: {
    findMany: <T extends Prisma.VodFindManyArgs>(
      args?: Prisma.SelectSubset<T, Prisma.VodFindManyArgs>,
    ) => Promise<Prisma.VodGetPayload<T>[]>;
    count: (args?: Prisma.VodCountArgs) => Promise<number>;
  };
  type: {
    findUnique: <T extends Prisma.TypeFindUniqueArgs>(
      args: Prisma.SelectSubset<T, Prisma.TypeFindUniqueArgs>,
    ) => Promise<Prisma.TypeGetPayload<T> | null>;
    findMany: <T extends Prisma.TypeFindManyArgs>(
      args?: Prisma.SelectSubset<T, Prisma.TypeFindManyArgs>,
    ) => Promise<Prisma.TypeGetPayload<T>[]>;
  };
  topic: {
    findMany: <T extends Prisma.TopicFindManyArgs>(
      args?: Prisma.SelectSubset<T, Prisma.TopicFindManyArgs>,
    ) => Promise<Prisma.TopicGetPayload<T>[]>;
  };
  art: {
    findMany: <T extends Prisma.ArtFindManyArgs>(
      args?: Prisma.SelectSubset<T, Prisma.ArtFindManyArgs>,
    ) => Promise<Prisma.ArtGetPayload<T>[]>;
  };
  link: {
    findMany: <T extends Prisma.LinkFindManyArgs>(
      args?: Prisma.SelectSubset<T, Prisma.LinkFindManyArgs>,
    ) => Promise<Prisma.LinkGetPayload<T>[]>;
  };
};

export type HomeTopLink = {
  vodId: number;
  vodName: string;
  href: string;
};

export type HomeRankItem = {
  vodId: number;
  vodName: string;
  typeName: string;
  playHref: string;
  detailHref: string;
};

export type HomeSection = {
  type: SiteType;
  list: VodCardData[];
  rank: HomeRankItem[];
};

export type HomeTopicItem = {
  topicId: number;
  topicName: string;
  topicSub: string;
  topicPic: string;
  topicPicThumb: string;
  topicPicSlide: string;
  topicBlurb: string;
  topicRemarks: string;
  topicHits: number;
};

export type HomeArtItem = {
  artId: number;
  typeId: number;
  artName: string;
  artPic: string;
  artPicThumb: string;
  artBlurb: string;
  artTime: number;
  artHits: number;
};

export type HomeNewTab = {
  id: number;
  label: string;
  href: string;
  vods: VodCardData[];
};

export type HomeLinkItem = {
  linkId: number;
  linkName: string;
  linkUrl: string;
};

export type HomeData = {
  bannerItems: BannerItem[];
  hot: VodCardData[];
  hotLinks: HomeTopLink[];
  todayCount: number | null;
  yugao: VodCardData[];
  yugaoTypeId: number;
  yugaoTitle: string;
  yugaoMoreHref: string;
  sections: HomeSection[];
  topics: HomeTopicItem[];
  arts: HomeArtItem[];
  newTabs: HomeNewTab[];
  links: HomeLinkItem[];
};

/**
 * Merge `primary` and `fallback` video lists up to `limit`, deduplicating by `vodId`
 * while preserving `primary` items first.
 */
export function fillUpTo<T extends { vodId: number }>(
  primary: T[],
  fallback: T[],
  limit: number,
): T[] {
  if (limit <= 0) return [];
  const seen = new Set<number>();
  const result: T[] = [];

  for (const item of primary) {
    if (result.length >= limit) break;
    if (seen.has(item.vodId)) continue;
    seen.add(item.vodId);
    result.push(item);
  }

  for (const item of fallback) {
    if (result.length >= limit) break;
    if (seen.has(item.vodId)) continue;
    seen.add(item.vodId);
    result.push(item);
  }

  return result;
}

function pickTypesByIds(ids: number[] | undefined, types: SiteType[], fallbackCount: number): SiteType[] {
  const list = ids?.length
    ? ids.map((id) => types.find((t) => t.typeId === id)).filter((t): t is SiteType => Boolean(t))
    : [];
  return list.length ? list : types.slice(0, fallbackCount);
}

type BannerVodRow = Prisma.VodGetPayload<{ select: typeof VOD_BANNER_SELECT }>;

function toBannerItem(v: BannerVodRow, playlink: number): BannerItem {
  const detailTail = v.vodSub || v.vodActor || v.vodClass || "";
  const statusTag = vodSubline(v);
  return {
    id: v.vodId,
    name: v.vodName,
    pic: (v.vodPic || v.vodPicSlide || "").trim(),
    sub: detailTail ? `[${statusTag}] ${detailTail}` : statusTag,
    link: vodLink(v, playlink),
    tag: v.vodClass?.split(/[,，/\s]+/).find(Boolean) || "热播",
  };
}

async function loadBannerItems(
  db: HomeDb,
  slideLevel: number,
  slideNum: number,
  playlink: number,
): Promise<BannerItem[]> {
  const primary = await db.vod.findMany({
    where: { vodStatus: 1, vodLevel: slideLevel },
    orderBy: { vodTime: "desc" },
    take: slideNum,
    select: VOD_BANNER_SELECT,
  });

  const hasPic = (v: BannerVodRow) => Boolean((v.vodPicSlide || v.vodPic || "").trim());
  const validPrimary = primary.filter(hasPic);

  let selected = validPrimary;
  if (validPrimary.length < slideNum) {
    const fallback = await db.vod.findMany({
      where: { vodStatus: 1 },
      orderBy: [{ vodHits: "desc" }, { vodTime: "desc" }],
      take: slideNum * 2,
      select: VOD_BANNER_SELECT,
    });
    const validFallback = fallback.filter(hasPic);
    selected = fillUpTo(validPrimary, validFallback, slideNum);
    if (selected.length === 0) {
      selected = fillUpTo(primary, fallback, slideNum);
    }
  }

  return selected.map((v) => toBannerItem(v, playlink));
}

async function loadHotLinks(db: HomeDb, playlink: number): Promise<HomeTopLink[]> {
  const primary = await db.vod.findMany({
    where: { vodStatus: 1, vodLevel: 5 },
    orderBy: { vodTime: "desc" },
    take: 6,
    select: VOD_TOP_SELECT,
  });

  const combined =
    primary.length < 6
      ? fillUpTo(
          primary,
          await db.vod.findMany({
            where: { vodStatus: 1 },
            orderBy: [{ vodHitsWeek: "desc" }, { vodTime: "desc" }],
            take: 6 + primary.length,
            select: VOD_TOP_SELECT,
          }),
          6,
        )
      : primary;

  return combined.map((v) => ({
    vodId: v.vodId,
    vodName: v.vodName,
    href: vodLink(v, playlink),
  }));
}

async function loadYugao(
  db: HomeDb,
  types: SiteType[],
  yugaoTypeId: number,
  playlink: number,
): Promise<{ items: VodCardData[]; title: string; moreHref: string }> {
  const parentMatch = types.find((t) => t.typeId === yugaoTypeId);
  const typeInfo = parentMatch
    ? { ...parentMatch, typeStatus: 1 }
    : await db.type.findUnique({
        where: { typeId: yugaoTypeId },
        select: { typeId: true, typeName: true, typePid: true, typeStatus: true },
      });

  const select = vodCardSelect(playlink);
  let items = await db.vod.findMany({
    where: typeVodWhere(yugaoTypeId, typeInfo?.typePid === 0),
    orderBy: { vodTime: "desc" },
    take: 12,
    select,
  });

  const fromConfiguredType = items.length > 0;
  if (!fromConfiguredType) {
    items = await db.vod.findMany({
      where: { vodStatus: 1, vodLevel: 3 },
      orderBy: { vodTime: "desc" },
      take: 12,
      select,
    });
  }

  if (items.length === 0) {
    items = await db.vod.findMany({
      where: { vodStatus: 1, vodState: "预告片" },
      orderBy: { vodTime: "desc" },
      take: 12,
      select,
    });
  }

  const title = typeInfo?.typeName || "新片预告";
  const moreHref =
    fromConfiguredType && typeInfo && typeInfo.typeStatus === 1
      ? `/vod/type/${typeInfo.typeId}`
      : "/vod/show";

  return { items, title, moreHref };
}

async function loadArts(db: HomeDb, articleTypeId: number): Promise<HomeArtItem[]> {
  const select = {
    artId: true,
    typeId: true,
    artName: true,
    artPic: true,
    artPicThumb: true,
    artBlurb: true,
    artTime: true,
    artHits: true,
  } satisfies Prisma.ArtSelect;

  const primary = await db.art.findMany({
    where: { artStatus: 1, typeId: articleTypeId },
    orderBy: { artTime: "desc" },
    take: 6,
    select,
  });

  if (primary.length > 0) return primary;

  return db.art.findMany({
    where: { artStatus: 1 },
    orderBy: { artTime: "desc" },
    take: 6,
    select,
  });
}

/**
 * Load all homepage sections in parallel with indexed queries and production-safe
 * fallbacks for empty `vod_level` recommendations or trailer categories.
 */
export async function loadHomeData(
  settings: Settings,
  types: SiteType[],
  db: HomeDb = prisma,
): Promise<HomeData> {
  const theme = settings.theme;
  const playlink = Number(theme.playlink) === 1 ? 1 : 0;
  const bannerEnabled = Number(theme.banner) === 1;
  const slideLevel = Number(theme.slideLevel) || 9;
  const slideNum = Math.max(1, Number(theme.slideNum) || 6);
  const hotNum = Math.max(1, Number(theme.hotNum) || 12);
  const homeNum = Math.max(1, Number(theme.homeNum) || 12);
  const showTodayCount = Number(theme.showTodayCount) === 1;
  const showYugao = Number(theme.showYugao) === 1;
  const yugaoTypeId = Number(theme.yugaoTypeId) || 45;
  const showRankSide = Number(theme.showRankSide) === 1;
  const showTopicHome = Number(theme.showTopicHome) === 1;
  const showArtHome = Number(theme.showArtHome) === 1;
  const articleTypeId = Number(theme.articleTypeId) || 5;
  const showNewTabs = Number(theme.showNewTabs) === 1;

  const sectionTypes = pickTypesByIds(theme.categoryHomeIds, types, 4);
  const navTabTypes = pickTypesByIds(theme.navIds, types, 7).slice(0, 4);
  const cardSelect = vodCardSelect(playlink);
  const todayStart = Math.floor(new Date().setHours(0, 0, 0, 0) / 1000);

  const sectionIndexById = new Map(sectionTypes.map((t, idx) => [t.typeId, idx]));
  const extraNewTabTypes = showNewTabs
    ? navTabTypes.filter((t) => !(homeNum >= 12 && sectionIndexById.has(t.typeId)))
    : [];

  const [
    bannerItems,
    hot,
    hotLinks,
    todayCount,
    yugaoData,
    typeMap,
    sectionLists,
    sectionRanks,
    topics,
    arts,
    allNewVods,
    extraNewTabLists,
    links,
  ] = await Promise.all([
    bannerEnabled ? loadBannerItems(db, slideLevel, slideNum, playlink) : Promise.resolve([]),
    db.vod.findMany({
      where: { vodStatus: 1 },
      orderBy: [{ vodHits: "desc" }, { vodTime: "desc" }],
      take: hotNum,
      select: cardSelect,
    }),
    loadHotLinks(db, playlink),
    showTodayCount
      ? db.vod.count({ where: { vodStatus: 1, vodTime: { gte: todayStart } } })
      : Promise.resolve(null),
    showYugao
      ? loadYugao(db, types, yugaoTypeId, playlink)
      : Promise.resolve({ items: [] as VodCardData[], title: "新片预告", moreHref: "/vod/show" }),
    showRankSide
      ? db === prisma
        ? getTypeNameMap()
        : db.type
            .findMany({ select: { typeId: true, typeName: true } })
            .then((rows) => new Map(rows.map((t) => [t.typeId, t.typeName])))
      : Promise.resolve(new Map<number, string>()),
    Promise.all(
      sectionTypes.map((type) =>
        db.vod.findMany({
          where: { vodStatus: 1, typeId1: type.typeId },
          orderBy: { vodTime: "desc" },
          take: homeNum,
          select: cardSelect,
        }),
      ),
    ),
    showRankSide
      ? Promise.all(
          sectionTypes.map((type) =>
            db.vod.findMany({
              where: { vodStatus: 1, typeId1: type.typeId },
              orderBy: { vodHits: "desc" },
              take: 10,
              select: VOD_RANK_SELECT,
            }),
          ),
        )
      : Promise.resolve([]),
    showTopicHome
      ? db.topic.findMany({
          where: { topicStatus: 1 },
          orderBy: [{ topicSort: "asc" }, { topicTime: "desc" }],
          take: 4,
          select: {
            topicId: true,
            topicName: true,
            topicSub: true,
            topicPic: true,
            topicPicThumb: true,
            topicPicSlide: true,
            topicBlurb: true,
            topicRemarks: true,
            topicHits: true,
          },
        })
      : Promise.resolve([]),
    showArtHome ? loadArts(db, articleTypeId) : Promise.resolve([]),
    showNewTabs
      ? db.vod.findMany({
          where: { vodStatus: 1 },
          orderBy: { vodTime: "desc" },
          take: 12,
          select: cardSelect,
        })
      : Promise.resolve([]),
    extraNewTabTypes.length > 0
      ? Promise.all(
          extraNewTabTypes.map((t) =>
            db.vod.findMany({
              where: { vodStatus: 1, typeId1: t.typeId },
              orderBy: { vodTime: "desc" },
              take: 12,
              select: cardSelect,
            }),
          ),
        )
      : Promise.resolve([]),
    db.link.findMany({
      orderBy: { linkSort: "asc" },
      take: 16,
      select: { linkId: true, linkName: true, linkUrl: true },
    }),
  ]);

  const extraNewTabById = new Map(extraNewTabTypes.map((t, idx) => [t.typeId, extraNewTabLists[idx] ?? []]));
  const newTabs: HomeNewTab[] = showNewTabs
    ? [
        { id: 0, label: "全部", href: "/vod/show", vods: allNewVods.map(slimVodCard) },
        ...navTabTypes.map((t): HomeNewTab => {
          const secIdx = sectionIndexById.get(t.typeId);
          const rawVods =
            secIdx !== undefined && homeNum >= 12
              ? (sectionLists[secIdx] ?? []).slice(0, 12)
              : (extraNewTabById.get(t.typeId) ?? []);
          return {
            id: t.typeId,
            label: t.typeName,
            href: `/vod/show/${t.typeId}`,
            vods: rawVods.map(slimVodCard),
          };
        }),
      ]
    : [];

  const sections: HomeSection[] = sectionTypes.map((type, idx) => ({
    type,
    list: sectionLists[idx] ?? [],
    rank: (sectionRanks[idx] ?? []).map((v) => ({
      vodId: v.vodId,
      vodName: v.vodName,
      typeName: typeMap.get(v.typeId) || type.typeName,
      playHref: vodPlayLink(v),
      detailHref: vodDetailLink(v),
    })),
  }));

  return {
    bannerItems,
    hot,
    hotLinks,
    todayCount,
    yugao: yugaoData.items,
    yugaoTypeId,
    yugaoTitle: yugaoData.title,
    yugaoMoreHref: yugaoData.moreHref,
    sections,
    topics,
    arts,
    newTabs,
    links,
  };
}
