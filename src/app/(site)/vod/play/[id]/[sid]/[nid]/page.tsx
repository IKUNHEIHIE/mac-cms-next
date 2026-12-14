import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import AdSlot from "@/components/site/AdSlot";
import CommentBox, { type CommentRow } from "@/components/site/CommentBox";
import MxIcon from "@/components/site/MxIcon";
import PlayTipsBanner from "@/components/site/PlayTipsBanner";
import PlayTracker from "@/components/site/PlayTracker";
import Player from "@/components/site/Player";
import PosterImage from "@/components/site/PosterImage";
import RankList from "@/components/site/RankList";
import ShareActions from "@/components/site/ShareActions";
import SourceTabs from "@/components/site/SourceTabs";
import VodBreadcrumbs, { type BreadcrumbItem } from "@/components/site/VodBreadcrumbs";
import VodCard from "@/components/site/VodCard";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getExtra } from "@/lib/extraSettings";
import {
  fmtHits,
  parsePlaySources,
  poster,
  stripTags,
  vodDetailLink,
  vodPlayLink,
  vodSubline,
} from "@/lib/maccms";
import { cacheGetOrSet } from "@/lib/redis";
import { getCachedRankVods, getSiteContext, getTypeById, getTypeNameMap } from "@/lib/site";
import { isCopyrightBlocked } from "@/lib/siteGuards";
import { vodCardSelect } from "@/lib/vodQuery";
import { buildShowTagHref, parsePositiveId, splitVodTags } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

const getVodById = cache((vodId: number) => prisma.vod.findUnique({ where: { vodId } }));

type ActivePlayerRow = {
  collectPlayerName: string;
  collectPlayerFile: string;
  collectPlayerType: string;
  collectPlayerFrom: string;
};

function getActiveCustomPlayers(): Promise<ActivePlayerRow[]> {
  return cacheGetOrSet<ActivePlayerRow[]>(
    "mac:cms:custom-players",
    120,
    () =>
      prisma.collect.findMany({
        where: { collectPlayerStatus: 1, NOT: { collectPlayerFile: "" } },
        orderBy: { collectId: "asc" },
        select: {
          collectPlayerName: true,
          collectPlayerFile: true,
          collectPlayerType: true,
          collectPlayerFrom: true,
        },
      }),
    { l1TtlMs: 15_000 },
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const vodId = parsePositiveId(id);
  if (!vodId) return { title: "在线播放" };

  const vod = await getVodById(vodId);
  return { title: vod ? `正在播放 ${vod.vodName}` : "在线播放" };
}

export default async function PlayPage({
  params,
}: {
  params: Promise<{ id: string; sid: string; nid: string }>;
}) {
  const p = await params;
  const vodId = parsePositiveId(p.id);
  if (!vodId) notFound();

  const vod = await getVodById(vodId);
  if (!vod) notFound();

  const [{ settings, types }, extra, session] = await Promise.all([
    getSiteContext(),
    getExtra(),
    getSessionUser(),
  ]);

  const { site, theme } = settings;
  const playlink = Number(theme.playlink) === 1 ? 1 : 0;
  const showPlayAd = Number(theme.playAd) === 1;
  const showComments = Number(site.comment_status) === 1 && Number(theme.comments) === 1;
  const copyrightBlocked = isCopyrightBlocked(site, vod);
  const sources = parsePlaySources(vod, extra.players);

  const reqSid = parsePositiveId(p.sid);
  const source = sources.length
    ? (reqSid ? sources.find((s) => s.sid === reqSid) : undefined) ||
      sources.find((s) => s.urls.some((u) => /\.(m3u8|mp4)/i.test(u.url))) ||
      sources[0]
    : null;
  const reqNid = parsePositiveId(p.nid) ?? 1;
  const nid = source ? Math.min(Math.max(1, reqNid), source.urls.length) : 1;
  const episode = source ? source.urls[nid - 1] : null;
  const prev = source && nid > 1 ? source.urls[nid - 2] : null;
  const next = source && nid < source.urls.length ? source.urls[nid] : null;

  const [related, rankVods, typeMap, comments, user, type, playerRows] = await Promise.all([
    prisma.vod.findMany({
      where: { typeId: vod.typeId, vodId: { not: vod.vodId }, vodStatus: 1 },
      orderBy: { vodTime: "desc" },
      take: 12,
      select: vodCardSelect(playlink),
    }),
    getCachedRankVods("all", 10),
    getTypeNameMap(),
    showComments
      ? prisma.comment.findMany({
          where: { commentMid: 1, commentRid: vod.vodId, commentStatus: 1 },
          orderBy: { commentTime: "desc" },
          take: 30,
        })
      : Promise.resolve([]),
    session
      ? prisma.user.findUnique({
          where: { userId: session.uid },
          select: { userId: true, userName: true, userNickName: true },
        })
      : Promise.resolve(null),
    getTypeById(vod.typeId),
    !copyrightBlocked && source ? getActiveCustomPlayers() : Promise.resolve([]),
  ]);

  const parentType =
    type && type.typePid > 0
      ? types.find((t) => t.typeId === type.typePid) ?? (await getTypeById(type.typePid))
      : null;

  const matchedPlayer = source
    ? playerRows.find((row) => {
        const codes = (row.collectPlayerFrom || "").split(",").map((v) => v.trim());
        return codes.includes("*") || codes.includes(source.from);
      })
    : undefined;
  const customPlayer = matchedPlayer?.collectPlayerFile
    ? {
        file: matchedPlayer.collectPlayerFile,
        kind: (matchedPlayer.collectPlayerType === "js" ? "js" : "html") as "html" | "js",
        name: matchedPlayer.collectPlayerName || undefined,
      }
    : undefined;

  const commentRows: CommentRow[] = comments.map((c) => ({
    commentId: c.commentId,
    commentName: c.commentName,
    commentTime: c.commentTime,
    commentContent: c.commentContent || "",
    commentUp: c.commentUp,
  }));

  const classTags = splitVodTags(vod.vodClass, 6);
  const areaTags = splitVodTags(vod.vodArea, 3);
  const langTags = splitVodTags(vod.vodLang, 3);
  const hasDownload = Boolean(vod.vodDownFrom?.trim());
  const fullDesc = stripTags(vod.vodContent || vod.vodBlurb || "") || "暂无剧情介绍";

  const breadcrumbs: BreadcrumbItem[] = [{ label: "首页", href: "/" }];
  if (parentType) {
    breadcrumbs.push({ label: parentType.typeName, href: `/vod/type/${parentType.typeId}` });
  }
  if (type) {
    breadcrumbs.push({ label: type.typeName, href: `/vod/show/${type.typeId}` });
  }
  breadcrumbs.push({ label: vod.vodName, href: `/vod/detail/${vod.vodId}` });
  if (episode) {
    breadcrumbs.push({
      label: episode.name,
      href: `/vod/play/${vod.vodId}/${source!.sid}/${nid}`,
    });
  }

  return (
    <>
      <section className="bg-slate-950 text-white border-b border-white/10">
        <div className="mx-container py-4 sm:py-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-300">
                <Link href="/" className="hover:text-white transition-colors">
                  首页
                </Link>
                {type ? (
                  <>
                    <span aria-hidden="true" className="text-slate-600">/</span>
                    <Link href={`/vod/show/${type.typeId}`} className="hover:text-white transition-colors">
                      {type.typeName}
                    </Link>
                  </>
                ) : null}
                <span aria-hidden="true" className="text-slate-600">/</span>
                <Link
                  href={`/vod/detail/${vod.vodId}`}
                  className="truncate max-w-[14rem] sm:max-w-xs font-medium text-white hover:text-blue-400 transition-colors"
                >
                  {vod.vodName}
                </Link>
                {episode ? (
                  <>
                    <span aria-hidden="true" className="text-slate-600">/</span>
                    <span className="truncate font-semibold text-blue-400">{episode.name}</span>
                  </>
                ) : null}
              </div>
              <h1 className="truncate text-lg sm:text-xl font-bold text-white">
                {vod.vodName}
                {episode ? (
                  <span className="ml-2 text-sm sm:text-base font-medium text-blue-300">
                    {episode.name}
                  </span>
                ) : null}
              </h1>
            </div>
            {source ? (
              <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-slate-200">
                当前线路：{source.show}
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-9 space-y-3 min-w-0">
              {!copyrightBlocked && source ? <PlayTipsBanner tips={theme.playTips} /> : null}

              {copyrightBlocked ? (
                <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-4 rounded-2xl border border-amber-400/30 bg-slate-900/95 px-6 py-8 text-center shadow-2xl">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
                    <MxIcon name="info" className="h-6 w-6" />
                  </span>
                  <div className="max-w-lg space-y-1.5">
                    <h2 className="text-lg sm:text-xl font-bold text-white">版权提示</h2>
                    <p className="text-sm leading-relaxed text-slate-300">
                      {site.copyright_notice || "该视频由于版权限制，暂不提供播放。"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <Link
                      href={`/vod/detail/${vod.vodId}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-mx-accent px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-mx-accent-hover"
                    >
                      <MxIcon name="back" className="h-4 w-4" />
                      <span>返回详情</span>
                    </Link>
                    <Link
                      href="/"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20"
                    >
                      <MxIcon name="home" className="h-4 w-4" />
                      <span>回到首页</span>
                    </Link>
                  </div>
                </div>
              ) : source && episode ? (
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
                  <Player
                    src={episode.url}
                    poster={poster(vod.vodPic)}
                    title={`${vod.vodName} ${episode.name}`}
                    from={source.from}
                    custom={customPlayer}
                  />
                </div>
              ) : (
                <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-slate-900 px-6 py-8 text-center">
                  <MxIcon name="info" className="h-9 w-9 text-blue-400" />
                  <p className="text-base font-semibold text-white">该影片暂无播放资源</p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Link
                      href={`/vod/detail/${vod.vodId}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-mx-accent px-5 py-2 text-sm font-semibold text-white hover:bg-mx-accent-hover"
                    >
                      <span>返回详情</span>
                    </Link>
                    <Link
                      href="/"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-5 py-2 text-sm font-medium text-white hover:bg-white/20"
                    >
                      <span>回到首页</span>
                    </Link>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  {!copyrightBlocked && source ? (
                    <>
                      {prev ? (
                        <Link
                          href={`/vod/play/${vod.vodId}/${source.sid}/${prev.nid}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 font-medium text-white transition-colors hover:bg-mx-accent hover:border-mx-accent"
                        >
                          <MxIcon name="chevronLeft" className="h-4 w-4" />
                          <span>上一集</span>
                        </Link>
                      ) : (
                        <span
                          aria-disabled="true"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 text-slate-500 cursor-not-allowed"
                        >
                          <MxIcon name="chevronLeft" className="h-4 w-4" />
                          <span>上一集</span>
                        </span>
                      )}

                      {next ? (
                        <Link
                          href={`/vod/play/${vod.vodId}/${source.sid}/${next.nid}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 font-medium text-white transition-colors hover:bg-mx-accent hover:border-mx-accent"
                        >
                          <span>下一集</span>
                          <MxIcon name="chevronRight" className="h-4 w-4" />
                        </Link>
                      ) : (
                        <span
                          aria-disabled="true"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 text-slate-500 cursor-not-allowed"
                        >
                          <span>下一集</span>
                          <MxIcon name="chevronRight" className="h-4 w-4" />
                        </span>
                      )}
                    </>
                  ) : null}

                  {sources.length > 0 ? (
                    <a
                      href="#bofy"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 font-medium text-slate-200 transition-colors hover:bg-white/20 hover:text-white"
                    >
                      <MxIcon name="sort" className="h-3.5 w-3.5" />
                      <span>切换线路</span>
                    </a>
                  ) : null}

                  <Link
                    href={`/vod/detail/${vod.vodId}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 font-medium text-slate-200 transition-colors hover:bg-white/20 hover:text-white"
                  >
                    <MxIcon name="info" className="h-3.5 w-3.5" />
                    <span>详情</span>
                  </Link>

                  {hasDownload ? (
                    <Link
                      href={`/vod/down/${vod.vodId}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 font-medium text-slate-200 transition-colors hover:bg-white/20 hover:text-white"
                    >
                      <MxIcon name="download" className="h-3.5 w-3.5" />
                      <span>下载</span>
                    </Link>
                  ) : null}

                  <Link
                    href={`/gbook?report=${vod.vodId}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 font-medium text-slate-200 transition-colors hover:bg-white/20 hover:text-white"
                  >
                    <MxIcon name="flag" className="h-3.5 w-3.5" />
                    <span>报错</span>
                  </Link>

                  {showComments ? (
                    <a
                      href="#pinglun"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 font-medium text-slate-200 transition-colors hover:bg-white/20 hover:text-white"
                    >
                      <MxIcon name="comment" className="h-3.5 w-3.5" />
                      <span>评论</span>
                    </a>
                  ) : null}
                </div>

                <div className="shrink-0">
                  <ShareActions
                    title={vod.vodName}
                    detailPath={`/vod/detail/${vod.vodId}`}
                    episodeName={episode?.name}
                  />
                </div>
              </div>
            </div>

            <aside className="lg:col-span-3 rounded-2xl border border-white/10 bg-slate-900/90 p-4 space-y-4">
              <div className="flex gap-3 border-b border-white/10 pb-3.5">
                <Link
                  href={`/vod/detail/${vod.vodId}`}
                  className="relative h-24 w-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-slate-800"
                >
                  <PosterImage
                    src={vod.vodPic}
                    alt={vod.vodName}
                    className="h-full w-full object-cover"
                  />
                </Link>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="line-clamp-2 text-base font-bold text-white leading-snug">
                    {vod.vodName}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
                    {type ? (
                      <Link
                        href={`/vod/show/${vod.typeId}`}
                        className="rounded bg-white/10 px-1.5 py-0.5 hover:text-white"
                      >
                        {type.typeName}
                      </Link>
                    ) : null}
                    {episode ? (
                      <span className="rounded bg-blue-500/25 px-1.5 py-0.5 font-medium text-blue-300">
                        {episode.name}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-400">
                    {vod.vodScore > 0 ? `${vod.vodScore.toFixed(1)}分 · ` : ""}
                    {vodSubline(vod)}
                  </p>
                </div>
              </div>

              {related.length > 0 ? (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    猜你喜欢
                  </h2>
                  <ul className="space-y-2.5">
                    {related.slice(0, 4).map((v) => (
                      <li key={v.vodId}>
                        <Link
                          href={vodPlayLink(v)}
                          className="group flex items-center gap-2.5 rounded-xl p-1.5 transition-colors hover:bg-white/10"
                        >
                          <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-800">
                            <PosterImage
                              src={v.vodPicThumb || v.vodPic}
                              alt={v.vodName}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-slate-100 group-hover:text-blue-400">
                              {v.vodName}
                            </p>
                            <p className="truncate text-[11px] text-slate-400">
                              {vodSubline(v)}
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </aside>
          </div>
        </div>
      </section>

      <div className="mx-container space-y-6 py-6">
        <VodBreadcrumbs items={breadcrumbs} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-9 space-y-6 min-w-0">
            <section className="mx-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-mx-text">
                  {vod.vodName}
                  {episode ? <span className="ml-2 text-base font-medium text-mx-accent">{episode.name}</span> : null}
                </h2>
                <div className="flex items-center gap-3 text-xs sm:text-sm text-mx-muted">
                  {vod.vodScore > 0 ? (
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      {vod.vodScore.toFixed(1)} 分
                    </span>
                  ) : null}
                  <span className="tabular-nums">{fmtHits(vod.vodHits)} 次播放</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {type ? (
                  <Link
                    href={`/vod/show/${vod.typeId}`}
                    className="mx-pill px-2.5 py-0.5 text-xs font-semibold text-mx-accent"
                  >
                    {type.typeName}
                  </Link>
                ) : null}
                {vod.vodYear ? (
                  <Link
                    href={buildShowTagHref(vod.typeId, "year", vod.vodYear)}
                    className="mx-pill px-2.5 py-0.5 text-xs"
                  >
                    {vod.vodYear}
                  </Link>
                ) : null}
                {areaTags.map((area) => (
                  <Link
                    key={area}
                    href={buildShowTagHref(vod.typeId, "area", area)}
                    className="mx-pill px-2.5 py-0.5 text-xs"
                  >
                    {area}
                  </Link>
                ))}
                {langTags.map((lang) => (
                  <Link
                    key={lang}
                    href={buildShowTagHref(vod.typeId, "lang", lang)}
                    className="mx-pill px-2.5 py-0.5 text-xs"
                  >
                    {lang}
                  </Link>
                ))}
                {classTags.map((cls) => (
                  <Link
                    key={cls}
                    href={buildShowTagHref(vod.typeId, "class", cls)}
                    className="mx-pill px-2.5 py-0.5 text-xs"
                  >
                    {cls}
                  </Link>
                ))}
              </div>

              <div className="space-y-1 text-xs sm:text-sm text-mx-muted">
                <p>
                  <strong className="font-medium text-mx-text">导演：</strong>
                  {vod.vodDirector || "未知"}
                  <span className="mx-2 text-mx-border">|</span>
                  <strong className="font-medium text-mx-text">主演：</strong>
                  {vod.vodActor || "未知"}
                </p>
                <p className="leading-relaxed text-mx-text/90 whitespace-pre-line">{fullDesc}</p>
              </div>
            </section>

            {sources.length > 0 && source ? (
              <section id="bofy" className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
                  <MxIcon name="play" className="h-5 w-5 text-mx-accent" />
                  <span>播放列表</span>
                </h2>
                <SourceTabs
                  key={`${vod.vodId}-${source.sid}-${nid}`}
                  vodId={vod.vodId}
                  sources={sources}
                  sid={source.sid}
                  nid={nid}
                />
              </section>
            ) : null}

            {showPlayAd ? <AdSlot slot="playBottom" /> : null}

            {related.length > 0 ? (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
                    <MxIcon name="fire" className="h-5 w-5 text-mx-accent" />
                    <span>相关推荐</span>
                  </h2>
                  {type ? (
                    <Link
                      href={`/vod/show/${vod.typeId}`}
                      className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-surface px-3 py-1 text-xs sm:text-sm font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent"
                    >
                      <span>更多{type.typeName}</span>
                      <MxIcon name="chevronRight" className="h-4 w-4" />
                    </Link>
                  ) : null}
                </div>

                <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
                  {related.map((v, i) => (
                    <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
                  ))}
                </ul>
              </section>
            ) : null}

            {showComments ? (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
                    <MxIcon name="comment" className="h-5 w-5 text-mx-accent" />
                    <span>评论互动</span>
                  </h2>
                  <span className="text-xs sm:text-sm text-mx-muted tabular-nums">
                    共 {commentRows.length} 条评论
                  </span>
                </div>
                <CommentBox
                  rid={vod.vodId}
                  initial={commentRows}
                  canPost={Boolean(user)}
                  userName={user?.userNickName || user?.userName}
                />
              </section>
            ) : null}
          </div>

          <aside className="lg:col-span-3 space-y-5">
            <div className="mx-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-mx-border pb-2.5">
                <h2 className="flex items-center gap-2 text-base font-bold text-mx-text">
                  <MxIcon name="rank" className="h-4 w-4 text-mx-accent" />
                  <span>热播影视</span>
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
                items={rankVods.map((v) => ({
                  vodId: v.vodId,
                  vodName: v.vodName,
                  typeName: typeMap.get(v.typeId) || "",
                  playHref: vodPlayLink(v),
                  detailHref: vodDetailLink(v),
                }))}
              />
            </div>
          </aside>
        </div>
      </div>

      {!copyrightBlocked && source ? (
        <PlayTracker rid={vod.vodId} sid={source.sid} nid={nid} loggedIn={Boolean(user)} />
      ) : null}
    </>
  );
}
