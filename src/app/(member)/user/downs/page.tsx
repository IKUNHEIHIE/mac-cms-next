import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import MemberPage from "@/components/member/MemberPage";
import UlogRemove from "@/components/member/UlogRemove";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import { prisma } from "@/lib/db";
import { getExtra } from "@/lib/extraSettings";
import { fmtTime, safeHref, timeAgo, vodPlayLink, vodSubline } from "@/lib/maccms";
import { resolvePlayProgressLabel } from "@/lib/memberCenter";
import { currentUser } from "@/lib/user";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "我的下载" };

export default async function DownsPage() {
  const user = await currentUser();
  if (!user) redirect("/user/login");

  const [logs, extra] = await Promise.all([
    prisma.ulog.findMany({
      where: { userId: user.userId, ulogType: 3 },
      orderBy: { ulogTime: "desc" },
      take: 100,
    }),
    getExtra(),
  ]);
  const vods = logs.length
    ? await prisma.vod.findMany({ where: { vodId: { in: logs.map((l) => l.ulogRid) } } })
    : [];

  const vodMap = new Map(vods.map((v) => [v.vodId, v]));
  const entries = logs
    .map((log) => {
      const vod = vodMap.get(log.ulogRid);
      return vod ? { log, vod } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <MemberPage
      title="我的下载"
      subtitle={entries.length ? `共 ${entries.length} 条资源下载记录` : "记录您访问过的影片下载资源"}
      action={
        <Link
          href="/vod/show"
          className="mx-pill min-h-9 px-3.5 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          浏览片库
        </Link>
      }
    >
      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-mx-border bg-mx-soft/35 px-4 py-14 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-mx-border bg-mx-surface text-mx-muted">
            <MxIcon name="download" className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-mx-text">暂无下载记录</h2>
            <p className="text-xs sm:text-sm text-mx-muted">
              在支持下载的影片页面获取资源后，记录会同步展示在这里。
            </p>
          </div>
          <Link
            href="/vod/show"
            className="mx-pill-active min-h-10 px-5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <MxIcon name="movie" className="h-4 w-4" />
            <span>去片库看看</span>
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 list-none m-0 p-0">
          {entries.map(({ log, vod }) => {
            const detailHref = safeHref(`/vod/detail/${vod.vodId}`, "/");
            const downHref = safeHref(`/vod/down/${vod.vodId}`, detailHref);
            const sid = log.ulogSid > 0 ? log.ulogSid : 1;
            const nid = log.ulogNid > 0 ? log.ulogNid : 1;
            const episodeHref =
              log.ulogSid > 0 || log.ulogNid > 0
                ? safeHref(`/vod/play/${vod.vodId}/${sid}/${nid}`, detailHref)
                : safeHref(vodPlayLink(vod), detailHref);
            const episodeHint =
              log.ulogSid > 0 || log.ulogNid > 0
                ? resolvePlayProgressLabel(
                    { vodPlayFrom: vod.vodDownFrom || vod.vodPlayFrom, vodPlayUrl: vod.vodDownUrl || vod.vodPlayUrl },
                    sid,
                    nid,
                    extra.players,
                  )
                : vodSubline(vod);

            return (
              <li
                key={log.ulogId}
                className="group flex gap-3.5 rounded-xl border border-mx-border bg-mx-soft/35 p-3.5 transition-colors hover:border-mx-accent/50 hover:bg-mx-soft/60"
              >
                <Link
                  href={downHref}
                  className="relative aspect-[2/3] w-20 sm:w-22 shrink-0 overflow-hidden rounded-lg border border-mx-border bg-mx-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                >
                  <PosterImage
                    src={vod.vodPicThumb || vod.vodPic}
                    alt={vod.vodName}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <Link
                      href={detailHref}
                      className="line-clamp-1 text-sm sm:text-base font-semibold text-mx-text transition-colors hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent rounded"
                    >
                      {vod.vodName}
                    </Link>
                    <p className="truncate text-xs text-mx-muted">
                      {episodeHint}
                      {vod.vodYear ? ` · ${vod.vodYear}` : ""}
                    </p>
                    <p className="text-xs text-mx-muted">
                      记录于{" "}
                      <time dateTime={fmtTime(log.ulogTime, true)} suppressHydrationWarning>
                        {timeAgo(log.ulogTime)}
                      </time>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={downHref}
                        className="mx-pill-active min-h-8 px-3 py-1 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                      >
                        <MxIcon name="download" className="h-3.5 w-3.5" />
                        <span>下载页</span>
                      </Link>
                      <Link
                        href={episodeHref}
                        className="mx-pill min-h-8 px-3 py-1 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                      >
                        <MxIcon name="play" className="h-3 w-3 text-mx-accent" />
                        <span>在线播放</span>
                      </Link>
                    </div>
                    <UlogRemove rid={vod.vodId} type={3} label="删除记录" itemName={vod.vodName} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </MemberPage>
  );
}
