import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { prisma } from "@/lib/db";
import { stripTags, vodPlayLink, vodSubline } from "@/lib/maccms";
import { pageParam } from "@/lib/site";
import { parsePlotEpisodes, parsePositiveId } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const vodId = parsePositiveId(id);
  if (!vodId) return { title: "分集剧情" };

  const vod = await prisma.vod.findUnique({ where: { vodId } });
  return { title: vod ? `${vod.vodName} 分集剧情` : "分集剧情" };
}

export default async function PlotPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const vodId = parsePositiveId(id);
  if (!vodId) notFound();

  const vod = await prisma.vod.findUnique({ where: { vodId } });
  if (!vod) notFound();

  const type = vod.typeId
    ? await prisma.type.findUnique({
        where: { typeId: vod.typeId },
        select: { typeId: true, typeName: true },
      })
    : null;

  const episodes = parsePlotEpisodes(vod.vodPlotName, vod.vodPlotDetail);
  const total = episodes.length;
  const size = 20;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const currentPage = Math.min(pageParam(sp.page), pageCount);
  const start = (currentPage - 1) * size;
  const rows = episodes.slice(start, start + size);
  const playHref = vodPlayLink(vod);

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          ...(type ? [{ label: type.typeName, href: `/vod/show/${type.typeId}` }] : []),
          { label: vod.vodName, href: `/vod/detail/${vod.vodId}` },
          { label: "分集剧情", href: `/plot/${vod.vodId}` },
        ]}
      />

      <section className="mx-card flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6 p-4 sm:p-6">
        <Link
          href={`/vod/detail/${vod.vodId}`}
          className="relative aspect-[2/3] w-24 sm:w-28 shrink-0 overflow-hidden rounded-xl border border-mx-border bg-mx-soft"
        >
          <PosterImage
            src={vod.vodPic}
            alt={vod.vodName}
            className="h-full w-full object-cover"
          />
        </Link>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-mx-text">{vod.vodName} · 分集剧情</h1>
            <span className="inline-flex items-center rounded-full border border-mx-border bg-mx-soft px-2.5 py-0.5 text-xs font-medium text-mx-accent">
              {vodSubline(vod)}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-mx-muted tabular-nums">
            共收录 {total} 集剧情介绍
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link href={playHref} className="mx-pill-active px-4 py-1.5 text-xs sm:text-sm">
              <MxIcon name="play" className="h-3.5 w-3.5" />
              <span>立即播放</span>
            </Link>
            <Link
              href={`/vod/detail/${vod.vodId}`}
              className="mx-pill px-4 py-1.5 text-xs sm:text-sm"
            >
              <MxIcon name="back" className="h-3.5 w-3.5 text-mx-accent" />
              <span>返回详情</span>
            </Link>
          </div>
        </div>
      </section>

      {rows.length === 0 ? (
        <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
          <MxIcon name="news" className="h-9 w-9 text-mx-muted" />
          <p className="text-base font-semibold text-mx-text">暂无分集剧情介绍</p>
          <Link href={`/vod/detail/${vod.vodId}`} className="mx-pill-active px-5 py-2 text-sm">
            返回影片详情
          </Link>
        </div>
      ) : (
        <section className="space-y-4">
          <ol className="space-y-3">
            {rows.map((ep, i) => (
              <li key={start + i} className="mx-card p-4 sm:p-5 space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-mx-soft px-2 text-xs font-bold text-mx-accent tabular-nums">
                    {start + i + 1}
                  </span>
                  <h2 className="text-base font-bold text-mx-text">{ep.name}</h2>
                </div>
                <p className="whitespace-pre-line text-sm leading-7 text-mx-text/90">
                  {stripTags(ep.detail) || "暂无剧情介绍"}
                </p>
              </li>
            ))}
          </ol>

          <Pagination
            page={currentPage}
            pageCount={pageCount}
            basePath={`/plot/${vod.vodId}`}
          />
        </section>
      )}
    </div>
  );
}
