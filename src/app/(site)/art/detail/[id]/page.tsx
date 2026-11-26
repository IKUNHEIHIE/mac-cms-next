import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import RankList from "@/components/site/RankList";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import VodCard from "@/components/site/VodCard";
import { parseInt32Id, parseTopicRelIds } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits, fmtTime, stripTags, timeAgo, vodDetailLink, vodPlayLink } from "@/lib/maccms";
import { safeHtml } from "@/lib/sanitize";
import { getSiteContext } from "@/lib/site";
import { VOD_RANK_SELECT, vodCardSelect } from "@/lib/vodQuery";
import { splitVodTags } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const artId = parseInt32Id(id);
  if (!artId) return { title: "影视资讯" };

  const art = await prisma.art.findUnique({ where: { artId } });
  if (!art) return { title: "影视资讯" };

  return {
    title: art.artName || "影视资讯",
    description: stripTags(art.artBlurb || art.artContent || "").slice(0, 120),
  };
}

export default async function ArtDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const artId = parseInt32Id(id);
  if (!artId) notFound();

  const [art, { settings }] = await Promise.all([
    prisma.art.findUnique({ where: { artId } }),
    getSiteContext(),
  ]);
  if (!art) notFound();

  const playlink = Number(settings.theme.playlink) === 1 ? 1 : 0;
  const relVodIds = parseTopicRelIds(art.artRelVod, 6);

  const [, type, more, rankVods, vodTypes, relVods] = await Promise.all([
    prisma.art.update({ where: { artId }, data: { artHits: { increment: 1 } } }),
    art.typeId > 0
      ? prisma.type.findUnique({
          where: { typeId: art.typeId },
          select: { typeId: true, typeName: true, typeStatus: true, typeMid: true },
        })
      : Promise.resolve(null),
    prisma.art.findMany({
      where: { artStatus: 1, artId: { not: artId } },
      orderBy: { artTime: "desc" },
      take: 6,
      select: {
        artId: true,
        artName: true,
        artPic: true,
        artPicThumb: true,
        artTime: true,
        artHits: true,
      },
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
    relVodIds.length
      ? prisma.vod.findMany({
          where: { vodId: { in: relVodIds }, vodStatus: 1 },
          select: vodCardSelect(playlink),
        })
      : Promise.resolve([]),
  ]);
  const typeMap = new Map(vodTypes.map((t) => [t.typeId, t.typeName]));
  const rankItems = rankVods.map((v) => ({
    vodId: v.vodId,
    vodName: v.vodName,
    typeName: typeMap.get(v.typeId) || "",
    playHref: vodPlayLink(v),
    detailHref: vodDetailLink(v),
  }));

  const relVodMap = new Map(relVods.map((v) => [v.vodId, v]));
  const orderedRelVods = relVodIds
    .map((vid) => relVodMap.get(vid))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  const artCategoryHref =
    type && type.typeStatus === 1 && type.typeMid === 2 ? `/art/type/${type.typeId}` : "/art";
  const tags = splitVodTags(art.artTag, 6);

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: type?.typeName || "影视资讯", href: artCategoryHref },
          { label: art.artName, href: `/art/detail/${art.artId}` },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6 min-w-0">
          <article className="mx-card p-5 sm:p-7 space-y-5">
            <header className="space-y-3 border-b border-mx-border pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={artCategoryHref}
                  className="rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs font-semibold text-mx-accent hover:border-mx-accent"
                >
                  {type?.typeName || "影视资讯"}
                </Link>
                {art.artRemarks ? (
                  <span className="rounded-full border border-mx-border bg-mx-surface px-2.5 py-0.5 text-xs text-mx-muted">
                    {art.artRemarks}
                  </span>
                ) : null}
              </div>

              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold leading-snug text-mx-text">
                {art.artName}
              </h1>

              {art.artSub ? (
                <p className="text-sm text-mx-muted">{art.artSub}</p>
              ) : null}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-mx-muted">
                {art.artAuthor ? <span>作者：{art.artAuthor}</span> : null}
                {art.artFrom ? <span>来源：{art.artFrom}</span> : null}
                <time dateTime={fmtTime(art.artTime, true)} suppressHydrationWarning>
                  {fmtTime(art.artTime, true)}（{timeAgo(art.artTime)}）
                </time>
                <span className="tabular-nums">{fmtHits(art.artHits + 1)} 阅读</span>
              </div>
            </header>

            {art.artBlurb ? (
              <p className="rounded-xl border border-mx-border bg-mx-soft/75 px-4 py-3 text-sm leading-relaxed text-mx-text">
                {stripTags(art.artBlurb)}
              </p>
            ) : null}

            {art.artPic ? (
              <div className="relative max-h-96 w-full overflow-hidden rounded-2xl border border-mx-border bg-mx-soft">
                <PosterImage
                  src={art.artPic}
                  alt={art.artName}
                  className="max-h-96 w-full object-cover"
                />
              </div>
            ) : null}

            <div
              className="space-y-4 text-sm sm:text-base leading-relaxed text-mx-text break-words [&_p]:leading-relaxed [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-xl [&_a]:text-mx-accent [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
              dangerouslySetInnerHTML={{ __html: safeHtml(art.artContent || "<p>暂无内容</p>") }}
            />

            {tags.length > 0 ? (
              <footer className="flex flex-wrap items-center gap-2 border-t border-mx-border pt-4">
                <span className="text-xs font-medium text-mx-muted">标签：</span>
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs text-mx-text"
                  >
                    {tag}
                  </span>
                ))}
              </footer>
            ) : null}
          </article>

          {orderedRelVods.length > 0 ? (
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
                <MxIcon name="movie" className="h-5 w-5 text-mx-accent" />
                <span>关联影视</span>
              </h2>
              <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 sm:gap-4">
                {orderedRelVods.map((v, idx) => (
                  <VodCard key={v.vodId} vod={v} playlink={playlink} num={idx + 1} />
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="lg:col-span-4 space-y-5">
          <section className="mx-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-mx-border pb-2.5">
              <h2 className="flex items-center gap-2 text-base font-bold text-mx-text">
                <MxIcon name="news" className="h-4 w-4 text-mx-accent" />
                <span>相关阅读</span>
              </h2>
              <Link
                href={artCategoryHref}
                className="text-xs font-medium text-mx-muted transition-colors hover:text-mx-accent"
              >
                更多资讯
              </Link>
            </div>
            {more.length === 0 ? (
              <p className="py-4 text-center text-sm text-mx-muted">暂无更多资讯</p>
            ) : (
              <ul className="space-y-3">
                {more.map((a) => (
                  <li key={a.artId} className="list-none">
                    <Link
                      href={`/art/detail/${a.artId}`}
                      className="group flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-mx-soft focus-visible:outline-2 focus-visible:outline-mx-accent"
                    >
                      <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-mx-border bg-mx-soft">
                        <PosterImage
                          src={a.artPicThumb || a.artPic}
                          alt={a.artName}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="line-clamp-2 text-xs sm:text-sm font-medium leading-snug text-mx-text transition-colors group-hover:text-mx-accent">
                          {a.artName}
                        </p>
                        <p className="text-[11px] text-mx-muted">
                          <time suppressHydrationWarning>{timeAgo(a.artTime)}</time> ·{" "}
                          <span className="tabular-nums">{fmtHits(a.artHits)}</span> 阅读
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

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
                完整榜单
              </Link>
            </div>
            <RankList items={rankItems} playlink={playlink} />
          </section>
        </aside>
      </div>
    </div>
  );
}
