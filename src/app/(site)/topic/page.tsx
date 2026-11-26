import type { Metadata } from "next";
import Link from "next/link";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { parsePageQuery } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits, stripTags } from "@/lib/maccms";
import { splitVodTags } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "影视专题" };

export default async function TopicIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const sp = await searchParams;
  const page = parsePageQuery(sp.page);
  const size = 24;

  const [total, topics] = await Promise.all([
    prisma.topic.count({ where: { topicStatus: 1 } }),
    prisma.topic.findMany({
      where: { topicStatus: 1 },
      orderBy: [{ topicSort: "asc" }, { topicTime: "desc" }],
      skip: (page - 1) * size,
      take: size,
    }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / size));

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "影视专题", href: "/topic" },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
            <MxIcon name="topic" className="h-6 w-6 text-mx-accent" />
            <span>影视专题</span>
          </h1>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-accent tabular-nums">
            共 {total} 个专题
          </span>
        </div>
        <p className="text-xs sm:text-sm text-mx-muted">
          精选系列大片、口碑佳作合集与主题片单推荐。
        </p>
      </section>

      {topics.length === 0 ? (
        <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
          <MxIcon name="topic" className="h-9 w-9 text-mx-muted" />
          <p className="text-base font-semibold text-mx-text">暂无影视专题</p>
          <Link href="/" className="mx-pill-active px-5 py-2 text-sm">
            返回首页
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {topics.map((t) => {
            const summary = stripTags(t.topicBlurb || t.topicSub || t.topicRemarks || "");
            const tags = splitVodTags(t.topicTag, 3);
            return (
              <li key={t.topicId} className="list-none min-w-0">
                <Link
                  href={`/topic/${t.topicId}`}
                  className="mx-card group flex h-full flex-col overflow-hidden hover:border-mx-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-mx-soft">
                    <PosterImage
                      src={t.topicPicSlide || t.topicPic || t.topicPicThumb}
                      alt={t.topicName}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent"
                    />
                    {t.topicRemarks ? (
                      <span className="absolute top-2.5 right-2.5 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                        {t.topicRemarks}
                      </span>
                    ) : null}
                    <span className="absolute bottom-2.5 right-2.5 rounded-md bg-white/15 px-2 py-0.5 text-[11px] text-white backdrop-blur-xs tabular-nums">
                      {fmtHits(t.topicHits)} 次浏览
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-2.5 p-4">
                    <div className="space-y-1.5">
                      <h2 className="line-clamp-1 text-base font-bold text-mx-text transition-colors group-hover:text-mx-accent">
                        {t.topicName}
                      </h2>
                      {summary ? (
                        <p className="line-clamp-2 text-xs sm:text-sm leading-relaxed text-mx-muted">
                          {summary}
                        </p>
                      ) : null}
                    </div>

                    {tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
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
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination page={page} pageCount={pageCount} basePath="/topic" />
    </div>
  );
}
