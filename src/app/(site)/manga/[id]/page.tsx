import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { parseInt32Id, parseMangaChapters } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits, stripTags, timeAgo } from "@/lib/maccms";
import { safeHtml } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const mangaId = parseInt32Id(id);
  if (!mangaId) return { title: "漫画详情" };

  const m = await prisma.manga.findUnique({ where: { mangaId } });
  if (!m) return { title: "漫画详情" };

  return {
    title: m.mangaName || "漫画详情",
    description: stripTags(m.mangaBlurb || m.mangaContent || "").slice(0, 120),
  };
}

export default async function MangaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const mangaId = parseInt32Id(id);
  if (!mangaId) notFound();

  const m = await prisma.manga.findUnique({ where: { mangaId } });
  if (!m) notFound();

  const groups = parseMangaChapters(m.mangaChapterUrl, m.mangaChapterFrom);
  const totalChapters = groups.reduce((acc, g) => acc + g.chapters.length, 0);

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "漫画频道", href: "/manga" },
          { label: m.mangaName, href: `/manga/${m.mangaId}` },
        ]}
      />

      <section className="mx-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start gap-5 sm:gap-7">
          <div className="relative aspect-[2/3] w-40 sm:w-48 shrink-0 overflow-hidden rounded-2xl border border-mx-border bg-mx-soft shadow-sm">
            <PosterImage
              src={m.mangaPic}
              alt={m.mangaName}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-mx-text">
                  {m.mangaName}
                </h1>
                <span className="rounded-full bg-mx-accent px-3 py-0.5 text-xs font-semibold text-white">
                  {m.mangaSerial || "连载中"}
                </span>
                {m.mangaRemarks ? (
                  <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs text-mx-accent">
                    {m.mangaRemarks}
                  </span>
                ) : null}
              </div>
              {m.mangaSub ? <p className="text-sm text-mx-muted">{m.mangaSub}</p> : null}
              <p className="text-sm leading-relaxed text-mx-muted">
                {stripTags(m.mangaBlurb) || "暂无作品简介"}
              </p>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl border border-mx-border bg-mx-soft/60 p-4 text-xs sm:text-sm">
              <div>
                <dt className="text-mx-muted">作者</dt>
                <dd className="mt-0.5 truncate font-medium text-mx-text">
                  {m.mangaAuthor || "未知"}
                </dd>
              </div>
              <div>
                <dt className="text-mx-muted">总话数</dt>
                <dd className="mt-0.5 font-medium text-mx-text tabular-nums">
                  {m.mangaTotal || totalChapters} 话
                </dd>
              </div>
              <div>
                <dt className="text-mx-muted">人气</dt>
                <dd className="mt-0.5 font-medium text-mx-text tabular-nums">
                  {fmtHits(m.mangaHits)}
                </dd>
              </div>
              <div>
                <dt className="text-mx-muted">更新时间</dt>
                <dd className="mt-0.5 font-medium text-mx-text">
                  <time suppressHydrationWarning>{timeAgo(m.mangaTime)}</time>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {m.mangaContent?.trim() ? (
        <section className="mx-card p-5 sm:p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
            <MxIcon name="info" className="h-5 w-5 text-mx-accent" />
            <span>作品介绍</span>
          </h2>
          <div
            className="space-y-3 text-sm sm:text-base leading-relaxed text-mx-text break-words [&_p]:leading-relaxed [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-xl [&_a]:text-mx-accent [&_a]:underline [&_a]:underline-offset-4"
            dangerouslySetInnerHTML={{ __html: safeHtml(m.mangaContent) }}
          />
        </section>
      ) : null}

      <section className="mx-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-mx-border pb-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
            <MxIcon name="topic" className="h-5 w-5 text-mx-accent" />
            <span>章节列表</span>
          </h2>
          <span className="text-xs text-mx-muted tabular-nums">共 {totalChapters} 话</span>
        </div>

        {groups.length === 0 ? (
          <div className="py-10 text-center text-sm text-mx-muted">暂无章节</div>
        ) : (
          <div className="space-y-5">
            {groups.map((grp, gIdx) => (
              <div key={`${grp.group}-${gIdx}`} className="space-y-3">
                {groups.length > 1 ? (
                  <h3 className="text-sm font-semibold text-mx-text">{grp.group}</h3>
                ) : null}
                <ul className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
                  {grp.chapters.map((ch, idx) => {
                    if (!ch.valid) {
                      return (
                        <li key={`${idx}-${ch.name}`} className="list-none">
                          <span
                            aria-disabled="true"
                            title="暂无有效章节链接"
                            className="flex min-h-10 w-full items-center justify-center rounded-xl border border-mx-border bg-mx-soft/40 px-3 py-2 text-center text-xs sm:text-sm text-mx-muted/60 cursor-not-allowed select-none truncate"
                          >
                            {ch.name}
                          </span>
                        </li>
                      );
                    }

                    const isExternal = /^https?:\/\//i.test(ch.url);
                    return (
                      <li key={`${idx}-${ch.name}`} className="list-none">
                        {isExternal ? (
                          <a
                            href={ch.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-10 w-full items-center justify-center rounded-xl border border-mx-border bg-mx-soft/70 px-3 py-2 text-center text-xs sm:text-sm font-medium text-mx-text transition-colors hover:border-mx-accent hover:bg-mx-soft hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-mx-accent"
                          >
                            <span className="truncate">{ch.name}</span>
                          </a>
                        ) : (
                          <Link
                            href={ch.url}
                            className="flex min-h-10 w-full items-center justify-center rounded-xl border border-mx-border bg-mx-soft/70 px-3 py-2 text-center text-xs sm:text-sm font-medium text-mx-text transition-colors hover:border-mx-accent hover:bg-mx-soft hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-mx-accent"
                          >
                            <span className="truncate">{ch.name}</span>
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
