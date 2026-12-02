import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { getSiteContext } from "@/lib/site";
import { CACHE_KEYS, cacheGet, cacheSet } from "@/lib/redis";
import { typeSeoFor } from "@/lib/typeSeo";
import { typeVodWhere, vodCardSelect } from "@/lib/vodQuery";
import {
  buildShowUrl,
  normalizeShowState,
  resolveShowFilterOptions,
  type ShowFilterKey,
  type ShowSearchParams,
} from "@/lib/vodShowQuery";
import AdSlot from "./AdSlot";
import MxIcon from "./MxIcon";
import Pagination from "./Pagination";
import VodBreadcrumbs, { type BreadcrumbItem } from "./VodBreadcrumbs";
import VodCard, { type VodCardData } from "./VodCard";

export type ShowTypeRecord = {
  typeId: number;
  typeName: string;
  typePid: number;
  typeExtend: string | null;
  typeDes?: string | null;
};

/**
 * Shared MXone 8-row filter library view used by both `/vod/show` and `/vod/show/[id]`.
 */
export default async function VodShowView({
  type,
  searchParams,
}: {
  type: ShowTypeRecord | null;
  searchParams: ShowSearchParams;
}) {
  const { settings, types } = await getSiteContext();
  const theme = settings.theme;
  const playlink = Number(theme.playlink) === 1 ? 1 : 0;
  const state = normalizeShowState(searchParams);
  const typeId = type?.typeId ?? 0;
  const activeParentId = type ? (type.typePid === 0 ? type.typeId : type.typePid) : 0;

  const [children, parentFromDb] = await Promise.all([
    activeParentId > 0
      ? prisma.type.findMany({
          where: { typePid: activeParentId, typeStatus: 1, typeMid: 1 },
          orderBy: { typeSort: "asc" },
          select: { typeId: true, typeName: true, typeExtend: true },
        })
      : Promise.resolve([]),
    type && type.typePid > 0
      ? (() => {
          const cachedParent = types.find((t) => t.typeId === type.typePid);
          return cachedParent
            ? Promise.resolve(cachedParent)
            : prisma.type.findUnique({
                where: { typeId: type.typePid },
                select: {
                  typeId: true,
                  typeName: true,
                  typeEn: true,
                  typePid: true,
                  typeMid: true,
                  typeExtend: true,
                },
              });
        })()
      : Promise.resolve(null),
  ]);

  const filters = resolveShowFilterOptions(type?.typeExtend, parentFromDb?.typeExtend);
  if (
    (state.class && !filters.class.includes(state.class)) ||
    (state.area && !filters.area.includes(state.area)) ||
    (state.year && !filters.year.includes(state.year)) ||
    (state.lang && !filters.lang.includes(state.lang))
  ) {
    notFound();
  }
  const isParent = type ? type.typePid === 0 : false;
  const where: Prisma.VodWhereInput = type ? typeVodWhere(type.typeId, isParent) : { vodStatus: 1 };
  if (state.class) where.vodClass = { contains: state.class };
  if (state.area) where.vodArea = { contains: state.area };
  if (state.year) where.vodYear = state.year;
  if (state.lang) where.vodLang = { contains: state.lang };
  if (state.letter) where.vodLetter = state.letter;

  const orderBy: Prisma.VodOrderByWithRelationInput =
    state.by === "hits"
      ? { vodHits: "desc" }
      : state.by === "score"
        ? { vodScore: "desc" }
        : { vodTime: "desc" };

  const size = 36;
  const cardSelect = vodCardSelect(playlink);
  const hotWhere: Prisma.VodWhereInput = type ? typeVodWhere(type.typeId, isParent) : { vodStatus: 1 };

  const version = (await cacheGet<number | string>(CACHE_KEYS.htmlVersion)) ?? "0";
  const queryDigest = createHash("sha1")
    .update(JSON.stringify({ typeId, page: state.page, by: state.by, class: state.class, area: state.area, year: state.year, lang: state.lang, letter: state.letter }))
    .digest("hex");
  const showCacheKey = `mac:cms:show:${version}:${queryDigest}`;
  const cached = await cacheGet<{ total: number; list: VodCardData[]; hot: VodCardData[] }>(showCacheKey);
  let total: number;
  let list: VodCardData[];
  let hot: VodCardData[];
  if (cached) {
    total = cached.total;
    list = cached.list;
    hot = cached.hot;
  } else {
    const [nextTotal, nextList, nextHot] = await Promise.all([
      prisma.vod.count({ where }),
      prisma.vod.findMany({
        where,
        orderBy,
        skip: (state.page - 1) * size,
        take: size,
        select: cardSelect,
      }),
      prisma.vod.findMany({
        where: hotWhere,
        orderBy: type ? { vodHits: "desc" } : [{ vodHitsWeek: "desc" }, { vodTime: "desc" }],
        take: 12,
        select: cardSelect,
      }),
    ]);
    total = nextTotal;
    list = nextList as unknown as VodCardData[];
    hot = nextHot as unknown as VodCardData[];
    await cacheSet(showCacheKey, { total, list, hot }, 60);
  }

  const pageCount = Math.max(1, Math.ceil(total / size));
  const currentQuery: Record<string, string | undefined> = {
    by: state.by !== "time" ? state.by : undefined,
    class: state.class,
    area: state.area,
    year: state.year,
    lang: state.lang,
    letter: state.letter,
    page: state.page > 1 ? String(state.page) : undefined,
  };
  const queryWithoutPage: Record<string, string | undefined> = {
    by: currentQuery.by,
    class: currentQuery.class,
    area: currentQuery.area,
    year: currentQuery.year,
    lang: currentQuery.lang,
    letter: currentQuery.letter,
  };

  const basePath = typeId > 0 ? `/vod/show/${typeId}` : "/vod/show";
  const breadcrumbs: BreadcrumbItem[] = [{ label: "首页", href: "/" }];
  if (parentFromDb) {
    breadcrumbs.push({ label: parentFromDb.typeName, href: `/vod/type/${parentFromDb.typeId}` });
  }
  if (type) {
    breadcrumbs.push({ label: `${type.typeName}片库`, href: `/vod/show/${type.typeId}` });
  } else {
    breadcrumbs.push({ label: "全部片库", href: "/vod/show" });
  }

  const filterRows: { key: ShowFilterKey; label: string; options: string[]; active?: string }[] = [
    { key: "class", label: "类型", options: filters.class, active: state.class },
    { key: "area", label: "地区", options: filters.area, active: state.area },
    { key: "year", label: "年份", options: filters.year, active: state.year },
    { key: "lang", label: "语言", options: filters.lang, active: state.lang },
    { key: "letter", label: "字母", options: filters.letter, active: state.letter },
  ];

  const activeChips: { label: string; clearHref: string }[] = [];
  if (state.class) {
    activeChips.push({
      label: `类型: ${state.class}`,
      clearHref: buildShowUrl(typeId, currentQuery, "class", ""),
    });
  }
  if (state.area) {
    activeChips.push({
      label: `地区: ${state.area}`,
      clearHref: buildShowUrl(typeId, currentQuery, "area", ""),
    });
  }
  if (state.year) {
    activeChips.push({
      label: `年份: ${state.year}`,
      clearHref: buildShowUrl(typeId, currentQuery, "year", ""),
    });
  }
  if (state.lang) {
    activeChips.push({
      label: `语言: ${state.lang}`,
      clearHref: buildShowUrl(typeId, currentQuery, "lang", ""),
    });
  }
  if (state.letter) {
    activeChips.push({
      label: `字母: ${state.letter}`,
      clearHref: buildShowUrl(typeId, currentQuery, "letter", ""),
    });
  }
  if (state.by !== "time") {
    activeChips.push({
      label: state.by === "hits" ? "排序: 按最热" : "排序: 按评分",
      clearHref: buildShowUrl(typeId, currentQuery, "by", ""),
    });
  }

  const intro = type ? type.typeDes || typeSeoFor(type.typeId, type.typeName).description : "";
  const sortOptions: { key: "time" | "hits" | "score"; label: string }[] = [
    { key: "time", label: "按最新" },
    { key: "hits", label: "按最热" },
    { key: "score", label: "按评分" },
  ];

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs items={breadcrumbs} />

      <section className="mx-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mx-border pb-3.5">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
                <MxIcon name="filter" className="h-5 w-5 text-mx-accent" />
                <span>{type ? `${type.typeName}片库` : "全部片库"}</span>
              </h1>
              <span className="inline-flex items-center rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs font-medium text-mx-muted tabular-nums">
                共 <strong className="mx-1 font-semibold text-mx-accent">{total}</strong> 部影片
              </span>
            </div>
            {intro ? <p className="text-xs sm:text-sm text-mx-muted line-clamp-2">{intro}</p> : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {type ? (
              <Link
                href={`/vod/type/${type.typeId}`}
                className="mx-pill text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <MxIcon name="home" className="h-3.5 w-3.5 text-mx-accent" />
                <span>频道首页</span>
              </Link>
            ) : null}
            {activeChips.length > 0 ? (
              <Link
                href={basePath}
                className="mx-pill text-xs sm:text-sm text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <MxIcon name="close" className="h-3.5 w-3.5" />
                <span>重置筛选</span>
              </Link>
            ) : null}
          </div>
        </div>

        <nav aria-label="片库多维筛选" className="space-y-2.5 text-xs sm:text-sm">
          {types.length > 0 ? (
            <div className="flex items-start gap-3 border-b border-mx-border/60 pb-2.5">
              <span className="w-12 shrink-0 py-1 font-semibold text-mx-muted">频道</span>
              <div className="mx-no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                {types.map((t) => {
                  const isActive = t.typeId === activeParentId;
                  return (
                    <Link
                      key={t.typeId}
                      href={state.by !== "time" ? `/vod/show/${t.typeId}?by=${state.by}` : `/vod/show/${t.typeId}`}
                      aria-current={isActive ? "true" : undefined}
                      className={`${isActive ? "mx-pill-active" : "mx-pill"} shrink-0 px-3 py-1 text-xs sm:text-sm`}
                    >
                      {t.typeName}
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}

          {children.length > 0 ? (
            <div className="flex items-start gap-3 border-b border-mx-border/60 pb-2.5">
              <span className="w-12 shrink-0 py-1 font-semibold text-mx-muted">分类</span>
              <div className="mx-no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                <Link
                  href={buildShowUrl(activeParentId, queryWithoutPage, "page", "")}
                  aria-current={typeId === activeParentId ? "true" : undefined}
                  className={`${typeId === activeParentId ? "mx-pill-active" : "mx-pill"} shrink-0 px-3 py-1 text-xs sm:text-sm`}
                >
                  全部
                </Link>
                {children.map((c) => {
                  const isActive = typeId === c.typeId;
                  return (
                    <Link
                      key={c.typeId}
                      href={buildShowUrl(c.typeId, queryWithoutPage, "page", "")}
                      aria-current={isActive ? "true" : undefined}
                      className={`${isActive ? "mx-pill-active" : "mx-pill"} shrink-0 px-3 py-1 text-xs sm:text-sm`}
                    >
                      {c.typeName}
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}

          {filterRows.map((row) => (
            <div
              key={row.key}
              className="flex items-start gap-3 border-b border-mx-border/60 pb-2.5"
            >
              <span className="w-12 shrink-0 py-1 font-semibold text-mx-muted">{row.label}</span>
              <div className="mx-no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                <Link
                  href={buildShowUrl(typeId, currentQuery, row.key, "")}
                  aria-current={!row.active ? "true" : undefined}
                  className={`${!row.active ? "mx-pill-active" : "mx-pill"} shrink-0 px-3 py-1 text-xs sm:text-sm`}
                >
                  全部
                </Link>
                {row.options.map((opt) => {
                  const isActive = row.active === opt;
                  return (
                    <Link
                      key={opt}
                      href={buildShowUrl(typeId, currentQuery, row.key, opt)}
                      aria-current={isActive ? "true" : undefined}
                      className={`${isActive ? "mx-pill-active" : "mx-pill"} shrink-0 px-3 py-1 text-xs sm:text-sm`}
                    >
                      {opt}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex items-start gap-3 pt-0.5">
            <span className="w-12 shrink-0 py-1 font-semibold text-mx-muted">排序</span>
            <div className="mx-no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
              {sortOptions.map((opt) => {
                const isActive = state.by === opt.key;
                const href =
                  opt.key === "time"
                    ? buildShowUrl(typeId, currentQuery, "by", "")
                    : buildShowUrl(typeId, currentQuery, "by", opt.key);
                return (
                  <Link
                    key={opt.key}
                    href={href}
                    aria-current={isActive ? "true" : undefined}
                    className={`${isActive ? "mx-pill-active" : "mx-pill"} shrink-0 px-3 py-1 text-xs sm:text-sm`}
                  >
                    {opt.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>

        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-mx-border pt-3 text-xs">
            <span className="font-medium text-mx-muted">已选条件：</span>
            {activeChips.map((chip) => (
              <Link
                key={chip.label}
                href={chip.clearHref}
                className="inline-flex items-center gap-1 rounded-full border border-mx-accent/40 bg-mx-soft px-2.5 py-1 font-medium text-mx-accent transition-colors hover:bg-mx-accent hover:text-white"
              >
                <span>{chip.label}</span>
                <MxIcon name="close" className="h-3 w-3" />
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      <AdSlot slot="list" />

      <section className="space-y-4">
        {list.length > 0 ? (
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {list.map((v, i) => (
              <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
            ))}
          </ul>
        ) : (
          <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
            <MxIcon name="filter" className="h-9 w-9 text-mx-muted" />
            <div className="space-y-1">
              <p className="text-base font-semibold text-mx-text">没有符合条件的影片</p>
              <p className="text-xs sm:text-sm text-mx-muted">
                请尝试放宽地区、年份或类型筛选条件，或查看热播推荐
              </p>
            </div>
            <Link href={basePath} className="mx-pill-active px-5 py-2 text-sm">
              清空筛选条件
            </Link>
          </div>
        )}

        <Pagination
          page={state.page}
          pageCount={pageCount}
          basePath={basePath}
          query={queryWithoutPage}
        />
      </section>

      {hot.length > 0 ? (
        <section className="space-y-4 pt-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
              <MxIcon name="fire" className="h-5 w-5 text-mx-accent" />
              <span>{type ? `${type.typeName}热播推荐` : "全站热播推荐"}</span>
            </h2>
            <Link
              href={type ? `/vod/show/${type.typeId}?by=hits` : "/label/rank"}
              className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-surface px-3 py-1 text-xs sm:text-sm font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent"
            >
              <span>更多热播</span>
              <MxIcon name="chevronRight" className="h-4 w-4" />
            </Link>
          </div>
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {hot.map((v, i) => (
              <VodCard key={`hot-${v.vodId}`} vod={v} playlink={playlink} num={i + 1} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
