import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import VodCard from "@/components/site/VodCard";
import { parseInt32Id, parseTopicRelIds } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits, stripTags } from "@/lib/maccms";
import { safeHtml } from "@/lib/sanitize";
import { getSiteContext } from "@/lib/site";
import { vodCardSelect } from "@/lib/vodQuery";
import { splitVodTags } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const topicId = parseInt32Id(id);
  if (!topicId) return { title: "专题" };

  const topic = await prisma.topic.findUnique({ where: { topicId } });
  if (!topic) return { title: "专题" };

  return {
    title: topic.topicTitle || topic.topicName || "专题",
    description: stripTags(topic.topicDes || topic.topicBlurb || topic.topicContent || "").slice(0, 120),
    keywords: topic.topicKey || undefined,
  };
}

export default async function TopicDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const topicId = parseInt32Id(id);
  if (!topicId) notFound();

  const topic = await prisma.topic.findUnique({ where: { topicId } });
  if (!topic) notFound();

  const { settings } = await getSiteContext();
  const playlink = Number(settings.theme.playlink) === 1 ? 1 : 0;
  const ids = parseTopicRelIds(topic.topicRelVod, 120);

  const vods = ids.length
    ? await prisma.vod.findMany({
        where: { vodId: { in: ids }, vodStatus: 1 },
        select: vodCardSelect(playlink),
      })
    : [];

  const vodMap = new Map(vods.map((v) => [v.vodId, v]));
  const ordered = ids
    .map((vid) => vodMap.get(vid))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  const coverSrc = topic.topicPicSlide || topic.topicPic || topic.topicPicThumb;
  const summary = stripTags(topic.topicBlurb || topic.topicSub || topic.topicRemarks || "");
  const tags = splitVodTags(topic.topicTag, 6);

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "影视专题", href: "/topic" },
          { label: topic.topicName, href: `/topic/${topic.topicId}` },
        ]}
      />

      <section className="relative overflow-hidden rounded-2xl border border-mx-border bg-slate-950 text-white shadow-sm">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <PosterImage
            src={coverSrc}
            alt=""
            className="h-full w-full scale-110 object-cover opacity-35 blur-md"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/60" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center gap-5 p-5 sm:p-7">
          <div className="relative aspect-video w-full md:w-72 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-lg">
            <PosterImage
              src={coverSrc}
              alt={topic.topicName}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-mx-accent px-2.5 py-0.5 font-semibold text-white">
                专题合集
              </span>
              {topic.topicRemarks ? (
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-white/90">
                  {topic.topicRemarks}
                </span>
              ) : null}
              <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-white/90 tabular-nums">
                {ordered.length} 部影片 · {fmtHits(topic.topicHits)} 次浏览
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-white">
              {topic.topicName}
            </h1>

            {summary ? (
              <p className="max-w-3xl text-sm leading-relaxed text-slate-200">{summary}</p>
            ) : null}

            {tags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs text-slate-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {topic.topicContent?.trim() ? (
        <section className="mx-card p-5 sm:p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
            <MxIcon name="info" className="h-5 w-5 text-mx-accent" />
            <span>专题导语</span>
          </h2>
          <div
            className="space-y-3 text-sm sm:text-base leading-relaxed text-mx-text break-words [&_p]:leading-relaxed [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-xl [&_a]:text-mx-accent [&_a]:underline [&_a]:underline-offset-4"
            dangerouslySetInnerHTML={{ __html: safeHtml(topic.topicContent) }}
          />
        </section>
      ) : null}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
            <MxIcon name="movie" className="h-5 w-5 text-mx-accent" />
            <span>专题片单</span>
          </h2>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-muted tabular-nums">
            {ordered.length} 部影片
          </span>
        </div>

        {ordered.length === 0 ? (
          <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
            <MxIcon name="movie" className="h-9 w-9 text-mx-muted" />
            <p className="text-base font-semibold text-mx-text">该专题暂无关联影片</p>
            <Link href="/topic" className="mx-pill-active px-5 py-2 text-sm">
              浏览全部专题
            </Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {ordered.map((v, i) => (
              <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
