import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import AdSlot from "@/components/site/AdSlot";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import PosterImage from "@/components/site/PosterImage";
import RankList from "@/components/site/RankList";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import VodCard, { type VodCardData } from "@/components/site/VodCard";
import { prisma } from "@/lib/db";
import { fmtHits, stripTags, vodDetailLink, vodPlayLink, vodSubline } from "@/lib/maccms";
import { SEARCH_COUNT_CAP, searchVodIds } from "@/lib/searchIndex";
import { getCachedRankVods, getSiteContext, getTypeNameMap } from "@/lib/site";
import { VOD_CARD_PLAY_SELECT, vodCardSelect } from "@/lib/vodQuery";
import {
  buildShowTagHref,
  normalizeVodSearchParams,
  splitVodTags,
  type VodSearchQuery,
} from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

type Search = VodSearchQuery;

const SEARCH_RESULT_SELECT = {
  ...VOD_CARD_PLAY_SELECT,
  typeId: true,
  vodArea: true,
  vodLang: true,
  vodDirector: true,
  vodBlurb: true,
  vodHits: true,
} satisfies Prisma.VodSelect;

type SearchResultVod = Prisma.VodGetPayload<{ select: typeof SEARCH_RESULT_SELECT }>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const { wd } = normalizeVodSearchParams(await searchParams);
  return { title: wd ? `搜索 ${wd}` : "影视搜索" };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { wd, klass, area, year, page } = normalizeVodSearchParams(sp);
  const size = 36;
  const { settings } = await getSiteContext();
  const { site, theme } = settings;
  const playlink = Number(theme.playlink) === 1 ? 1 : 0;

  const queried = Boolean(wd || klass || area || year);
  let results: SearchResultVod[] = [];
  let latest: VodCardData[] = [];
  let total = 0;
  let totalCapped = false;

  const [mainData, rank, typeMap] = await Promise.all([
    queried
      ? (async () => {
          const found = await searchVodIds({
            wd,
            klass,
            area,
            year,
            skip: (page - 1) * size,
            take: size,
          });
          if (found.ids.length === 0) {
            return { results: [] as SearchResultVod[], latest: [] as VodCardData[], total: found.total, capped: Boolean(found.capped) };
          }
          const rows = await prisma.vod.findMany({
            where: { vodId: { in: found.ids } },
            select: SEARCH_RESULT_SELECT,
          });
          const byId = new Map(rows.map((v) => [v.vodId, v]));
          return {
            results: found.ids
              .map((id) => byId.get(id))
              .filter((v): v is SearchResultVod => Boolean(v)),
            latest: [] as VodCardData[],
            total: found.total,
            capped: Boolean(found.capped),
          };
        })()
      : prisma.vod
          .findMany({
            where: { vodStatus: 1 },
            orderBy: { vodTime: "desc" },
            take: 18,
            select: vodCardSelect(playlink),
          })
          .then((rows) => ({
            results: [] as SearchResultVod[],
            latest: rows as VodCardData[],
            total: 0,
            capped: false,
          })),
    getCachedRankVods("week", 10),
    getTypeNameMap(),
  ]);

  results = mainData.results;
  latest = mainData.latest;
  total = mainData.total;
  totalCapped = mainData.capped;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const hotTags = (site.search_hot || "")
    .split(/[,，\r\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 10);
  const queryLabel = wd || klass || area || year || "";

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          {
            label: queryLabel ? `搜索：${queryLabel}` : "影视搜索",
            href: wd ? `/vod/search?wd=${encodeURIComponent(wd)}` : "/vod/search",
          },
        ]}
      />

      <section className="mx-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
            <MxIcon name="search" className="h-5 w-5 text-mx-accent" />
            <span>
              {queried ? (
                <>
                  与“<span className="text-mx-accent">{queryLabel}</span>”相关的结果
                </>
              ) : (
                "全站影视搜索"
              )}
            </span>
          </h1>
          {queried ? (
            <span className="inline-flex items-center rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs font-medium text-mx-muted tabular-nums">
              共 <strong className="mx-1 font-semibold text-mx-accent">{totalCapped ? `${SEARCH_COUNT_CAP}+` : total}</strong> 条结果
            </span>
          ) : null}
        </div>

        <form
          action="/vod/search"
          method="get"
          role="search"
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="relative flex-1">
            <label htmlFor="vod-search-input" className="sr-only">
              搜索影片、演员、导演或关键词
            </label>
            <input
              id="vod-search-input"
              type="search"
              name="wd"
              defaultValue={wd}
              placeholder="输入片名、主演、导演或关键词…"
              className="h-11 w-full rounded-xl border border-mx-border bg-mx-soft/75 px-4 text-sm text-mx-text placeholder:text-mx-muted transition-colors focus:border-mx-accent focus:bg-mx-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-mx-accent/30"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-mx-accent px-6 text-sm font-semibold text-white transition-colors hover:bg-mx-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <MxIcon name="search" className="h-4 w-4" />
            <span>立即搜索</span>
          </button>
        </form>

        {hotTags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-mx-muted">
              <MxIcon name="fire" className="h-3.5 w-3.5 text-mx-accent" />
              <span>热门搜索：</span>
            </span>
            {hotTags.map((tag) => (
              <Link
                key={tag}
                href={`/vod/search?wd=${encodeURIComponent(tag)}`}
                className={`${wd === tag ? "mx-pill-active" : "mx-pill"} px-2.5 py-1 text-xs`}
              >
                {tag}
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-9 space-y-5 min-w-0">
          <AdSlot slot="search" />

          {queried ? (
            results.length > 0 ? (
              <ul className="space-y-4">
                {results.map((v) => {
                  const typeName = typeMap.get(v.typeId) || "";
                  const classTags = splitVodTags(v.vodClass, 3);
                  const areaTags = splitVodTags(v.vodArea, 2);
                  const playHref = vodPlayLink(v);
                  const detailHref = vodDetailLink(v);
                  const subline = vodSubline(v);
                  const summary = stripTags(v.vodBlurb || "") || "暂无剧情简介";
                  const hasScore = typeof v.vodScore === "number" && v.vodScore > 0;

                  return (
                    <li
                      key={v.vodId}
                      className="mx-card flex gap-3.5 sm:gap-5 p-3.5 sm:p-4 hover:border-mx-accent/50"
                    >
                      <Link
                        href={detailHref}
                        title={v.vodName}
                        className="group relative aspect-[2/3] w-24 sm:w-32 shrink-0 overflow-hidden rounded-xl border border-mx-border bg-mx-soft"
                      >
                        <PosterImage
                          src={v.vodPicThumb || v.vodPic}
                          alt={v.vodName}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                        />
                        {hasScore ? (
                          <span className="absolute top-1.5 right-1.5 rounded-md bg-amber-500/95 px-1.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                            {v.vodScore.toFixed(1)}
                          </span>
                        ) : null}
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="min-w-0 text-base sm:text-lg font-bold text-mx-text">
                              <Link
                                href={detailHref}
                                className="hover:text-mx-accent transition-colors"
                              >
                                {v.vodName}
                              </Link>
                            </h2>
                            {subline ? (
                              <span className="rounded-md border border-mx-border bg-mx-soft px-2 py-0.5 text-xs font-medium text-mx-accent">
                                {subline}
                              </span>
                            ) : null}
                            {v.vodHits > 0 ? (
                              <span className="text-xs text-mx-muted tabular-nums">
                                {fmtHits(v.vodHits)} 次播放
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            {typeName && v.typeId > 0 ? (
                              <Link
                                href={`/vod/show/${v.typeId}`}
                                className="mx-pill px-2.5 py-0.5 text-xs"
                              >
                                {typeName}
                              </Link>
                            ) : null}
                            {v.vodYear ? (
                              <Link
                                href={buildShowTagHref(v.typeId, "year", v.vodYear)}
                                className="mx-pill px-2.5 py-0.5 text-xs"
                              >
                                {v.vodYear}
                              </Link>
                            ) : null}
                            {areaTags.map((area) => (
                              <Link
                                key={area}
                                href={buildShowTagHref(v.typeId, "area", area)}
                                className="mx-pill px-2.5 py-0.5 text-xs"
                              >
                                {area}
                              </Link>
                            ))}
                            {classTags.map((cls) => (
                              <Link
                                key={cls}
                                href={buildShowTagHref(v.typeId, "class", cls)}
                                className="mx-pill px-2.5 py-0.5 text-xs"
                              >
                                {cls}
                              </Link>
                            ))}
                          </div>

                          <p className="truncate text-xs sm:text-sm text-mx-muted">
                            {v.vodDirector ? `导演：${v.vodDirector} · ` : ""}
                            主演：{v.vodActor || "未知"}
                          </p>

                          <p className="line-clamp-2 text-xs sm:text-sm leading-relaxed text-mx-text/85">
                            {summary}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Link
                            href={playHref}
                            className="mx-pill-active px-4 py-1.5 text-xs sm:text-sm"
                          >
                            <MxIcon name="play" className="h-3.5 w-3.5" />
                            <span>立即播放</span>
                          </Link>
                          <Link
                            href={detailHref}
                            className="mx-pill px-4 py-1.5 text-xs sm:text-sm"
                          >
                            <MxIcon name="info" className="h-3.5 w-3.5 text-mx-accent" />
                            <span>查看详情</span>
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
                <MxIcon name="search" className="h-9 w-9 text-mx-muted" />
                <div className="space-y-1">
                  <p className="text-base font-semibold text-mx-text">
                    很抱歉，暂无与“{queryLabel}”相关的影片
                  </p>
                  <p className="text-xs sm:text-sm text-mx-muted">
                    请尝试简化关键词或核对拼写；如需管理员补全片源，可前往留言板反馈
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Link href="/gbook" className="mx-pill-active px-4 py-2 text-xs sm:text-sm">
                    去留言板求片
                  </Link>
                  <Link href="/vod/show" className="mx-pill px-4 py-2 text-xs sm:text-sm">
                    浏览全部片库
                  </Link>
                </div>
              </div>
            )
          ) : (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
                  <MxIcon name="clock" className="h-5 w-5 text-mx-accent" />
                  <span>最新更新</span>
                </h2>
                <Link
                  href="/map"
                  className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-surface px-3 py-1 text-xs sm:text-sm font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent"
                >
                  <span>更多</span>
                  <MxIcon name="chevronRight" className="h-4 w-4" />
                </Link>
              </div>
              <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
                {latest.map((v, i) => (
                  <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
                ))}
              </ul>
            </section>
          )}

          {queried ? (
            <Pagination
              page={page}
              pageCount={pageCount}
              basePath="/vod/search"
              query={{ wd: wd || undefined, class: klass, area, year }}
            />
          ) : null}
        </div>

        <aside className="lg:col-span-3 mx-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-mx-border pb-2.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-mx-text">
              <MxIcon name="rank" className="h-4 w-4 text-mx-accent" />
              <span>周热播榜</span>
            </h2>
            <Link
              href="/label/rank"
              className="text-xs font-medium text-mx-muted transition-colors hover:text-mx-accent"
            >
              完整榜单
            </Link>
          </div>
          <RankList
            playlink={playlink}
            items={rank.map((v) => ({
              vodId: v.vodId,
              vodName: v.vodName,
              typeName: typeMap.get(v.typeId) || "",
              playHref: vodPlayLink(v),
              detailHref: vodDetailLink(v),
            }))}
          />
        </aside>
      </div>
    </div>
  );
}
