import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import PosterImage from "@/components/site/PosterImage";
import RankList from "@/components/site/RankList";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { parseInt32Id, parsePageQuery } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits, fmtTime, stripTags, timeAgo, vodDetailLink, vodPlayLink } from "@/lib/maccms";
import { getSiteContext } from "@/lib/site";
import { typeSeoFor } from "@/lib/typeSeo";
import { VOD_RANK_SELECT } from "@/lib/vodQuery";
import { splitVodTags } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const typeId = parseInt32Id(id);
  if (!typeId) return { title: "影视资讯" };

  const type = await prisma.type.findUnique({ where: { typeId } });
  if (!type || type.typeStatus !== 1 || type.typeMid !== 2) return { title: "影视资讯" };

  const seo = typeSeoFor(type.typeId, type.typeName);
  return {
    title: type.typeTitle || seo.title,
    description: type.typeDes || seo.description,
    keywords: type.typeKey || seo.keywords,
  };
}

export default async function ArtTypePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const typeId = parseInt32Id(id);
  if (!typeId) notFound();

  const type = await prisma.type.findUnique({ where: { typeId } });
  if (!type || type.typeStatus !== 1 || type.typeMid !== 2) notFound();

  const page = parsePageQuery(sp.page);
  const size = 12;

  const [{ settings }, total, list, artTypes, hotArts, rankVods, vodTypes] = await Promise.all([
    getSiteContext(),
    prisma.art.count({ where: { typeId, artStatus: 1 } }),
    prisma.art.findMany({
      where: { typeId, artStatus: 1 },
      orderBy: { artTime: "desc" },
      skip: (page - 1) * size,
      take: size,
    }),
    prisma.type.findMany({
      where: { typeStatus: 1, typeMid: 2 },
      orderBy: { typeSort: "asc" },
      select: { typeId: true, typeName: true },
    }),
    prisma.art.findMany({
      where: { artStatus: 1 },
      orderBy: [{ artHits: "desc" }, { artTime: "desc" }],
      take: 8,
      select: { artId: true, artName: true, artHits: true, artTime: true },
    }),
    prisma.vod.findMany({
      where: { vodStatus: 1 },
      orderBy: [{ vodHitsWeek: "desc" }, { vodTime: "desc" }],
      take: 10,
      select: VOD_RANK_SELECT,
    }),
    prisma.type.findMany({
      where: { typeMid: 1 },
      select: { typeId: true, typeName: true },
    }),
  ]);

  const playlink = Number(settings.theme.playlink) === 1 ? 1 : 0;
  const typeMap = new Map(vodTypes.map((t) => [t.typeId, t.typeName]));
  const rankItems = rankVods.map((v) => ({
    vodId: v.vodId,
    vodName: v.vodName,
    typeName: typeMap.get(v.typeId) || "",
    playHref: vodPlayLink(v),
    detailHref: vodDetailLink(v),
  }));

  const seo = typeSeoFor(type.typeId, type.typeName);
  const intro = type.typeDes || seo.description;
  const pageCount = Math.max(1, Math.ceil(total / size));

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "影视资讯", href: "/art" },
          { label: type.typeName, href: `/art/type/${type.typeId}` },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
                <MxIcon name="news" className="h-6 w-6 text-mx-accent" />
                <span>{type.typeName}</span>
              </h1>
              <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs font-medium text-mx-accent tabular-nums">
                共 {total} 篇
              </span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-mx-muted">{intro}</p>
          </div>
        </div>

        {artTypes.length > 1 ? (
          <nav aria-label="资讯分类" className="flex flex-wrap items-center gap-2 border-t border-mx-border pt-3">
            {artTypes.map((t) => {
              const active = t.typeId === typeId;
              return (
                <Link
                  key={t.typeId}
                  href={`/art/type/${t.typeId}`}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "mx-pill-active px-3.5 py-1 text-xs sm:text-sm"
                      : "mx-pill px-3.5 py-1 text-xs sm:text-sm"
                  }
                >
                  {t.typeName}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 space-y-4 min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
            <MxIcon name="clock" className="h-5 w-5 text-mx-accent" />
            <span>最新资讯</span>
          </h2>

          {list.length === 0 ? (
            <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
              <MxIcon name="news" className="h-9 w-9 text-mx-muted" />
              <p className="text-base font-semibold text-mx-text">当前分类暂无文章</p>
              <Link href="/" className="mx-pill-active px-5 py-2 text-sm">
                返回首页
              </Link>
            </div>
          ) : (
            <ul className="space-y-3.5">
              {list.map((a) => {
                const tags = splitVodTags(a.artTag, 3);
                const blurb = stripTags(a.artBlurb || a.artContent || "");
                return (
                  <li key={a.artId} className="list-none">
                    <Link
                      href={`/art/detail/${a.artId}`}
                      className="mx-card group flex flex-col sm:flex-row gap-4 p-4 hover:border-mx-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                    >
                      <div className="relative aspect-video sm:w-48 sm:aspect-[16/10] shrink-0 overflow-hidden rounded-xl border border-mx-border bg-mx-soft">
                        <PosterImage
                          src={a.artPicThumb || a.artPic}
                          alt={a.artName}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                        />
                        {a.artRemarks ? (
                          <span className="absolute top-2 right-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                            {a.artRemarks}
                          </span>
                        ) : null}
                      </div>

                      <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                        <div className="space-y-1.5">
                          <h3 className="line-clamp-2 text-base sm:text-lg font-semibold leading-snug text-mx-text transition-colors group-hover:text-mx-accent">
                            {a.artName}
                          </h3>
                          {blurb ? (
                            <p className="line-clamp-2 text-xs sm:text-sm leading-relaxed text-mx-muted">
                              {blurb}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-mx-muted">
                          <div className="flex flex-wrap items-center gap-3">
                            {a.artAuthor ? <span>作者：{a.artAuthor}</span> : null}
                            <time dateTime={fmtTime(a.artTime)} suppressHydrationWarning>
                              {timeAgo(a.artTime)}
                            </time>
                            <span className="tabular-nums">{fmtHits(a.artHits)} 阅读</span>
                          </div>
                          {tags.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-md border border-mx-border bg-mx-soft px-2 py-0.5 text-[11px] text-mx-muted"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <Pagination page={page} pageCount={pageCount} basePath={`/art/type/${typeId}`} />
        </section>

        <aside className="lg:col-span-4 space-y-5">
          {hotArts.length > 0 ? (
            <section className="mx-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-mx-border pb-2.5">
                <h2 className="flex items-center gap-2 text-base font-bold text-mx-text">
                  <MxIcon name="fire" className="h-4 w-4 text-mx-accent" />
                  <span>热门资讯</span>
                </h2>
              </div>
              <ol className="space-y-1.5">
                {hotArts.map((item, idx) => (
                  <li key={item.artId}>
                    <Link
                      href={`/art/detail/${item.artId}`}
                      className="group flex items-start gap-2.5 rounded-xl px-2 py-2 text-sm transition-colors hover:bg-mx-soft focus-visible:outline-2 focus-visible:outline-mx-accent"
                    >
                      <span
                        className={[
                          "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold tabular-nums",
                          idx === 0
                            ? "bg-amber-600 text-white"
                            : idx === 1
                              ? "bg-slate-500 text-white"
                              : idx === 2
                                ? "bg-orange-700 text-white"
                                : "border border-mx-border bg-mx-soft text-mx-muted",
                        ].join(" ")}
                      >
                        {idx + 1}
                      </span>
                      <span className="min-w-0 flex-1 line-clamp-2 text-xs sm:text-sm font-medium text-mx-text transition-colors group-hover:text-mx-accent">
                        {item.artName}
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-mx-muted">
                        {fmtHits(item.artHits)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section className="mx-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-mx-border pb-2.5">
              <h2 className="flex items-center gap-2 text-base font-bold text-mx-text">
                <MxIcon name="rank" className="h-4 w-4 text-mx-accent" />
                <span>热播榜单</span>
              </h2>
              <Link
                href="/label/rank"
                className="text-xs font-medium text-mx-muted transition-colors hover:text-mx-accent"
              >
                全部榜单
              </Link>
            </div>
            <RankList items={rankItems} playlink={playlink} />
          </section>
        </aside>
      </div>
    </div>
  );
}
