import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { prisma } from "@/lib/db";
import { getExtra } from "@/lib/extraSettings";
import { parsePlaySources, safeHref, vodPlayLink, vodSubline } from "@/lib/maccms";
import { parsePositiveId } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const vodId = parsePositiveId(id);
  if (!vodId) return { title: "资源下载" };

  const vod = await prisma.vod.findUnique({ where: { vodId } });
  return { title: vod ? `${vod.vodName} 下载` : "资源下载" };
}

export default async function VodDownPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const vodId = parsePositiveId(id);
  if (!vodId) notFound();

  const [vod, extra] = await Promise.all([
    prisma.vod.findUnique({ where: { vodId } }),
    getExtra(),
  ]);
  if (!vod) notFound();

  const type = vod.typeId
    ? await prisma.type.findUnique({
        where: { typeId: vod.typeId },
        select: { typeId: true, typeName: true },
      })
    : null;

  const sources = parsePlaySources(
    { vodPlayFrom: vod.vodDownFrom, vodPlayUrl: vod.vodDownUrl },
    extra.players,
  );
  const playHref = vodPlayLink(vod);

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          ...(type ? [{ label: type.typeName, href: `/vod/show/${type.typeId}` }] : []),
          { label: vod.vodName, href: `/vod/detail/${vod.vodId}` },
          { label: "资源下载", href: `/vod/down/${vod.vodId}` },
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
            <h1 className="text-xl sm:text-2xl font-bold text-mx-text">{vod.vodName} · 资源下载</h1>
            <span className="inline-flex items-center rounded-full border border-mx-border bg-mx-soft px-2.5 py-0.5 text-xs font-medium text-mx-accent">
              {vodSubline(vod)}
            </span>
          </div>
          {vod.vodActor ? (
            <p className="truncate text-xs sm:text-sm text-mx-muted">主演：{vod.vodActor}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              href={playHref}
              className="mx-pill-active px-4 py-1.5 text-xs sm:text-sm"
            >
              <MxIcon name="play" className="h-3.5 w-3.5" />
              <span>在线观看</span>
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

      {sources.length === 0 ? (
        <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
          <MxIcon name="download" className="h-9 w-9 text-mx-muted" />
          <p className="text-base font-semibold text-mx-text">暂无可用下载地址</p>
          <Link href={`/vod/detail/${vod.vodId}`} className="mx-pill-active px-5 py-2 text-sm">
            返回影片详情
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {sources.map((s) => (
            <section key={s.sid} className="mx-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-mx-border pb-2.5">
                <h2 className="flex items-center gap-2 text-base font-bold text-mx-text">
                  <MxIcon name="download" className="h-4 w-4 text-mx-accent" />
                  <span>{s.show}</span>
                </h2>
                <span className="text-xs text-mx-muted tabular-nums">共 {s.urls.length} 项</span>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {s.urls.map((u) => {
                  const href = safeHref(u.url);
                  const isValid = href !== "#";
                  return (
                    <li key={u.nid} className="min-w-0">
                      {isValid ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 rounded-xl border border-mx-border bg-mx-soft/60 px-3.5 py-2.5 text-sm font-medium text-mx-text transition-colors hover:border-mx-accent hover:bg-mx-soft hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                        >
                          <span className="truncate">{u.name}</span>
                          <MxIcon name="download" className="h-4 w-4 shrink-0 text-mx-accent" />
                        </a>
                      ) : (
                        <span
                          aria-disabled="true"
                          className="flex items-center justify-between gap-2 rounded-xl border border-mx-border bg-mx-soft/30 px-3.5 py-2.5 text-sm text-mx-muted cursor-not-allowed"
                        >
                          <span className="truncate">{u.name}</span>
                          <span className="shrink-0 text-xs">无效链接</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
