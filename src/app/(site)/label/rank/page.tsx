import type { Metadata } from "next";
import Link from "next/link";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs, { type BreadcrumbItem } from "@/components/site/VodBreadcrumbs";
import {
  RANK_PERIOD_TABS,
  buildRankHref,
  normalizeRankPeriod,
  parseInt32Id,
} from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits, safeHref, vodLink, vodSubline } from "@/lib/maccms";
import { getSiteContext, type SiteType } from "@/lib/site";
import { VOD_CARD_PLAY_SELECT, typeVodWhere } from "@/lib/vodQuery";
import { firstQueryValue } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "排行榜" };

const RANK_VOD_SELECT = {
  ...VOD_CARD_PLAY_SELECT,
  typeId: true,
  vodHits: true,
  vodHitsDay: true,
  vodHitsWeek: true,
  vodHitsMonth: true,
} as const;

type RankVod = {
  vodId: number;
  vodName: string;
  vodPic: string;
  vodPicThumb: string;
  vodRemarks: string;
  vodSerial: string;
  vodScore: number;
  vodYear: string;
  vodClass: string;
  vodActor: string;
  vodSub: string;
  vodPlayFrom: string;
  vodPlayUrl: string | null;
  typeId: number;
  vodHits: number;
  vodHitsDay: number;
  vodHitsWeek: number;
  vodHitsMonth: number;
};

function pickColumnTypes(ids: number[] | undefined, types: SiteType[], max = 4): SiteType[] {
  const chosen = ids?.length
    ? ids.map((id) => types.find((t) => t.typeId === id)).filter((t): t is SiteType => Boolean(t))
    : [];
  const base = chosen.length ? chosen : types;
  return base.slice(0, max);
}

function getRankBadgeClass(index: number) {
  if (index === 0) return "bg-amber-500 text-white shadow-xs";
  if (index === 1) return "bg-slate-500 text-white shadow-xs";
  if (index === 2) return "bg-orange-700 text-white shadow-xs";
  return "border border-mx-border bg-mx-soft text-mx-muted";
}

export default async function RankPage({
  searchParams,
}: {
  searchParams: Promise<{ by?: string | string[]; type?: string | string[] }>;
}) {
  const sp = await searchParams;
  const tab = normalizeRankPeriod(sp.by);
  const reqTypeId = parseInt32Id(firstQueryValue(sp.type));

  const [{ settings, types }, childParentRows] = await Promise.all([
    getSiteContext(),
    prisma.type.findMany({
      where: { typePid: { gt: 0 }, typeStatus: 1, typeMid: 1 },
      select: { typePid: true },
      distinct: ["typePid"],
    }),
  ]);

  const parentHasChildren = new Set(childParentRows.map((r) => r.typePid));
  const activeType = reqTypeId ? types.find((t) => t.typeId === reqTypeId) ?? null : null;
  const activeTypeId = activeType?.typeId ?? 0;
  const playlink = Number(settings.theme.playlink) === 1 ? 1 : 0;
  const globalOrderBy = [{ [tab.field]: "desc" as const }, { vodTime: "desc" as const }];
  const categoryOrderBy = tab.key === "all" ? { vodHits: "desc" as const } : globalOrderBy;

  const columnTypes =
    activeTypeId === 0 ? pickColumnTypes(settings.theme.categoryHomeIds, types, 4) : [];

  const [overallList, columnLists] = await Promise.all([
    prisma.vod.findMany({
      where:
        activeTypeId > 0
          ? typeVodWhere(activeTypeId, parentHasChildren.has(activeTypeId))
          : { vodStatus: 1 },
      orderBy: activeTypeId > 0 ? categoryOrderBy : globalOrderBy,
      take: 60,
      select: RANK_VOD_SELECT,
    }),
    activeTypeId === 0
      ? Promise.all(
          columnTypes.map((cat) =>
            prisma.vod.findMany({
              where: typeVodWhere(cat.typeId, parentHasChildren.has(cat.typeId)),
              orderBy: categoryOrderBy,
              take: 10,
              select: RANK_VOD_SELECT,
            }),
          ),
        )
      : Promise.resolve([]),
  ]);

  const breadcrumbs: BreadcrumbItem[] = [
    { label: "首页", href: "/" },
    { label: "排行榜", href: "/label/rank" },
  ];
  if (activeType) {
    breadcrumbs.push({
      label: `${activeType.typeName}榜单`,
      href: buildRankHref(activeType.typeId, tab.key),
    });
  }

  const metricLabel =
    tab.key === "day"
      ? "今日热度"
      : tab.key === "week"
        ? "本周热度"
        : tab.key === "month"
          ? "本月热度"
          : "总热度";

  const hitValue = (v: RankVod) => v[tab.field];

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs items={breadcrumbs} />

      <section className="mx-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
              <MxIcon name="rank" className="h-6 w-6 text-mx-accent" />
              <span>{activeType ? `${activeType.typeName}排行榜` : "影视排行榜"}</span>
            </h1>
            <p className="text-xs sm:text-sm text-mx-muted">
              按{metricLabel}实时统计，支持切换全站总榜、日榜、周榜、月榜与频道榜单。
            </p>
          </div>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-accent">
            当前：{tab.label}
          </span>
        </div>

        <div className="space-y-3 border-t border-mx-border pt-3.5">
          <nav
            aria-label="榜单周期"
            className="mx-no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
          >
            <span className="shrink-0 text-xs font-medium text-mx-muted">周期：</span>
            {RANK_PERIOD_TABS.map((t) => {
              const active = t.key === tab.key;
              return (
                <Link
                  key={t.key}
                  href={buildRankHref(activeTypeId, t.key)}
                  aria-current={active ? "true" : undefined}
                  className={
                    active
                      ? "mx-pill-active shrink-0 px-4 py-1.5 text-xs sm:text-sm"
                      : "mx-pill shrink-0 px-4 py-1.5 text-xs sm:text-sm"
                  }
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>

          {types.length > 0 ? (
            <nav
              aria-label="榜单频道"
              className="mx-no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              <span className="shrink-0 text-xs font-medium text-mx-muted">频道：</span>
              <Link
                href={buildRankHref(0, tab.key)}
                aria-current={activeTypeId === 0 ? "true" : undefined}
                className={
                  activeTypeId === 0
                    ? "mx-pill-active shrink-0 px-3.5 py-1 text-xs sm:text-sm"
                    : "mx-pill shrink-0 px-3.5 py-1 text-xs sm:text-sm"
                }
              >
                全部频道
              </Link>
              {types.map((cat) => {
                const active = cat.typeId === activeTypeId;
                return (
                  <Link
                    key={cat.typeId}
                    href={buildRankHref(cat.typeId, tab.key)}
                    aria-current={active ? "true" : undefined}
                    className={
                      active
                        ? "mx-pill-active shrink-0 px-3.5 py-1 text-xs sm:text-sm"
                        : "mx-pill shrink-0 px-3.5 py-1 text-xs sm:text-sm"
                    }
                  >
                    {cat.typeName}
                  </Link>
                );
              })}
            </nav>
          ) : null}
        </div>
      </section>

      {activeTypeId === 0 && columnTypes.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
              <MxIcon name="fire" className="h-5 w-5 text-mx-accent" />
              <span>各频道{tab.label} Top 10</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {columnTypes.map((cat, cIdx) => {
              const items = columnLists[cIdx] ?? [];
              const topOne = items[0];
              const rest = items.slice(1);

              return (
                <section key={cat.typeId} className="mx-card flex flex-col p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-mx-border pb-2.5">
                    <h3 className="flex items-center gap-1.5 text-base font-bold text-mx-text">
                      <MxIcon name="rank" className="h-4 w-4 text-mx-accent" />
                      <span>{cat.typeName}{tab.label}</span>
                    </h3>
                    <Link
                      href={buildRankHref(cat.typeId, tab.key)}
                      className="inline-flex items-center gap-0.5 text-xs font-medium text-mx-muted transition-colors hover:text-mx-accent"
                    >
                      <span>更多</span>
                      <MxIcon name="chevronRight" className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {!topOne ? (
                    <p className="py-8 text-center text-sm text-mx-muted">暂无榜单数据</p>
                  ) : (
                    <>
                      <Link
                        href={safeHref(vodLink(topOne, playlink), `/vod/detail/${topOne.vodId}`)}
                        className="group flex items-center gap-3 rounded-xl border border-mx-border bg-mx-soft/65 p-2.5 transition-colors hover:border-mx-accent/60 focus-visible:outline-2 focus-visible:outline-mx-accent"
                      >
                        <div className="relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-lg border border-mx-border bg-mx-surface">
                          <PosterImage
                            src={topOne.vodPicThumb || topOne.vodPic}
                            alt={topOne.vodName}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute top-1 left-1 inline-flex h-5 w-5 items-center justify-center rounded-md bg-amber-500 text-[11px] font-bold text-white shadow-xs">
                            1
                          </span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="line-clamp-2 text-sm font-bold leading-snug text-mx-text transition-colors group-hover:text-mx-accent">
                            {topOne.vodName}
                          </p>
                          <p className="truncate text-xs text-mx-muted">
                            {vodSubline(topOne)}
                          </p>
                          <p className="text-[11px] font-medium text-mx-accent tabular-nums">
                            {fmtHits(hitValue(topOne))} 热度
                          </p>
                        </div>
                      </Link>

                      <ol start={2} className="space-y-1">
                        {rest.map((v, rIdx) => {
                          const rankNum = rIdx + 2;
                          return (
                            <li key={v.vodId}>
                              <Link
                                href={safeHref(vodLink(v, playlink), `/vod/detail/${v.vodId}`)}
                                title={v.vodName}
                                className="group flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm transition-colors hover:bg-mx-soft focus-visible:outline-2 focus-visible:outline-mx-accent"
                              >
                                <span
                                  className={[
                                    "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold tabular-nums",
                                    getRankBadgeClass(rankNum - 1),
                                  ].join(" ")}
                                >
                                  {rankNum}
                                </span>
                                <span className="min-w-0 flex-1 truncate font-medium text-mx-text transition-colors group-hover:text-mx-accent">
                                  {v.vodName}
                                </span>
                                <span className="shrink-0 text-[11px] text-mx-muted tabular-nums">
                                  {fmtHits(hitValue(v))}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ol>
                    </>
                  )}
                </section>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
            <MxIcon name="movie" className="h-5 w-5 text-mx-accent" />
            <span>
              {activeType ? `${activeType.typeName} ${tab.label}` : `全站${tab.label}`} Top{" "}
              {overallList.length}
            </span>
          </h2>
          {activeType ? (
            <Link href={buildRankHref(0, tab.key)} className="mx-pill px-3.5 py-1 text-xs">
              查看全部频道榜单
            </Link>
          ) : null}
        </div>

        {overallList.length === 0 ? (
          <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
            <MxIcon name="rank" className="h-9 w-9 text-mx-muted" />
            <p className="text-base font-semibold text-mx-text">暂无排行榜数据</p>
            <Link href="/label/rank" className="mx-pill-active px-5 py-2 text-sm">
              查看全站总榜
            </Link>
          </div>
        ) : (
          <ol className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {overallList.map((v, i) => {
              const href = safeHref(vodLink(v, playlink), `/vod/detail/${v.vodId}`);
              const subline = vodSubline(v);
              const badgeClass = getRankBadgeClass(i);

              return (
                <li key={v.vodId} className="list-none min-w-0">
                  <Link
                    href={href}
                    title={v.vodName}
                    className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-mx-border bg-mx-soft shadow-xs transition-[border-color,box-shadow] duration-200 group-hover:border-mx-accent/60 group-hover:shadow-md">
                      <PosterImage
                        src={v.vodPicThumb || v.vodPic}
                        alt={v.vodName}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                      />

                      <span
                        className={[
                          "absolute top-2 left-2 z-10 inline-flex h-6 min-w-6 items-center justify-center rounded-lg px-1.5 text-xs font-bold tabular-nums",
                          badgeClass,
                        ].join(" ")}
                      >
                        {i + 1}
                      </span>

                      <span className="absolute top-2 right-2 z-10 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                        {v.vodScore > 0 ? `${v.vodScore.toFixed(1)}分` : subline}
                      </span>

                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent"
                      />
                      <span className="pointer-events-none absolute right-2 bottom-2 left-2 z-10 truncate text-[11px] font-medium text-white/90 tabular-nums">
                        {metricLabel} {fmtHits(hitValue(v))}
                      </span>
                    </div>

                    <p className="mt-2 truncate text-sm font-semibold text-mx-text transition-colors group-hover:text-mx-accent">
                      {v.vodName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-mx-muted">
                      {v.vodSub || v.vodActor || subline}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
