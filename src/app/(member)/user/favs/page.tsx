import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import MemberPage from "@/components/member/MemberPage";
import UlogRemove from "@/components/member/UlogRemove";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import PosterImage from "@/components/site/PosterImage";
import { prisma } from "@/lib/db";
import { fmtTime, safeHref, timeAgo, vodPlayLink, vodSubline } from "@/lib/maccms";
import { currentUser } from "@/lib/user";
import { parsePositiveId } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "我的收藏" };

const PAGE_SIZE = 24;

export default async function FavsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const [user, sp] = await Promise.all([currentUser(), searchParams]);
  if (!user) redirect("/user/login");

  const logs = await prisma.ulog.findMany({
    where: { userId: user.userId, ulogType: 1 },
    orderBy: { ulogTime: "desc" },
  });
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

  const pageCount = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const rawPage = parsePositiveId(sp.page) ?? 1;
  const page = Math.min(rawPage, pageCount);
  const visibleEntries = entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <MemberPage
      title="我的收藏"
      subtitle={entries.length ? `共收藏 ${entries.length} 部影片，随时继续观看` : "收藏喜欢的影片，方便日后快速回看"}
      action={
        <Link
          href="/vod/show"
          className="mx-pill min-h-9 px-3.5 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          去片库逛逛
        </Link>
      }
    >
      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-mx-border bg-mx-soft/35 px-4 py-14 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-mx-border bg-mx-surface text-mx-muted">
            <MxIcon name="heart" className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-mx-text">还没有收藏任何影视</h2>
            <p className="text-xs sm:text-sm text-mx-muted">
              在影片详情页点击「收藏」后，就会出现在这里。
            </p>
          </div>
          <Link
            href="/vod/show"
            className="mx-pill-active min-h-10 px-5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <MxIcon name="movie" className="h-4 w-4" />
            <span>浏览片库</span>
          </Link>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 list-none m-0 p-0">
            {visibleEntries.map(({ log, vod }) => {
              const detailHref = safeHref(`/vod/detail/${vod.vodId}`, "/");
              const playHref = safeHref(vodPlayLink(vod), detailHref);
              const metaParts = [vodSubline(vod), vod.vodYear, vod.vodArea].filter(Boolean);

              return (
                <li
                  key={log.ulogId}
                  className="group flex gap-3.5 rounded-xl border border-mx-border bg-mx-soft/35 p-3.5 transition-colors hover:border-mx-accent/50 hover:bg-mx-soft/60"
                >
                  <Link
                    href={detailHref}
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
                      {metaParts.length ? (
                        <p className="truncate text-xs text-mx-muted">
                          {metaParts.join(" · ")}
                        </p>
                      ) : null}
                      <p className="text-xs text-mx-muted">
                        收藏于{" "}
                        <time dateTime={fmtTime(log.ulogTime, true)} suppressHydrationWarning>
                          {timeAgo(log.ulogTime)}
                        </time>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={playHref}
                        className="mx-pill-active min-h-8 px-3 py-1 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                      >
                        <MxIcon name="play" className="h-3 w-3" />
                        <span>立即播放</span>
                      </Link>
                      <UlogRemove rid={vod.vodId} type={1} label="取消收藏" itemName={vod.vodName} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <Pagination page={page} pageCount={pageCount} basePath="/user/favs" />
        </>
      )}
    </MemberPage>
  );
}
