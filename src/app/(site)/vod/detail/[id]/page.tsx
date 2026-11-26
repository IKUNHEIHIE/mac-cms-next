import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AdSlot from "@/components/site/AdSlot";
import CommentBox, { type CommentRow } from "@/components/site/CommentBox";
import FavButton from "@/components/site/FavButton";
import MxIcon from "@/components/site/MxIcon";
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
  stripTags,
  timeAgo,
  vodDetailLink,
  vodPlayLink,
  vodSubline,
} from "@/lib/maccms";
import { getSiteContext } from "@/lib/site";
import { VOD_RANK_SELECT, vodCardSelect } from "@/lib/vodQuery";
import {
  buildShowTagHref,
  parsePlotEpisodes,
  parsePositiveId,
  splitVodTags,
} from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const vodId = parsePositiveId(id);
  if (!vodId) return { title: "影片详情" };

  const vod = await prisma.vod.findUnique({ where: { vodId } });
  if (!vod) return { title: "影片详情" };

  return {
    title: vod.vodName,
    description: stripTags(vod.vodBlurb || vod.vodContent || "").slice(0, 120),
  };
}

export default async function VodDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const vodId = parsePositiveId(id);
  if (!vodId) notFound();

  const vod = await prisma.vod.findUnique({ where: { vodId } });
  if (!vod) notFound();

  const [{ settings, types }, extra, session] = await Promise.all([
    getSiteContext(),
    getExtra(),
    getSessionUser(),
  ]);

  const { site, theme } = settings;
  const playlink = Number(theme.playlink) === 1 ? 1 : 0;
  const showUser = Number(site.user_status) === 1;
  const showComments = Number(site.comment_status) === 1 && Number(theme.comments) === 1;

  const [type, related, rankVods, allTypes, comments, user, favRow] = await Promise.all([
    prisma.type.findUnique({ where: { typeId: vod.typeId } }),
    prisma.vod.findMany({
      where: { typeId: vod.typeId, vodId: { not: vod.vodId }, vodStatus: 1 },
      orderBy: { vodTime: "desc" },
      take: 12,
      select: vodCardSelect(playlink),
    }),
    prisma.vod.findMany({
      where: { vodStatus: 1 },
      orderBy: { vodHits: "desc" },
      take: 10,
      select: VOD_RANK_SELECT,
    }),
    prisma.type.findMany({ select: { typeId: true, typeName: true } }),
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
    session && showUser
      ? prisma.ulog.findFirst({
          where: { userId: session.uid, ulogType: 1, ulogRid: vod.vodId },
          select: { ulogId: true },
        })
      : Promise.resolve(null),
  ]);

  const parentType =
    type && type.typePid > 0
      ? types.find((t) => t.typeId === type.typePid) ??
        (await prisma.type.findUnique({
          where: { typeId: type.typePid },
          select: { typeId: true, typeName: true },
        }))
      : null;

  const typeMap = new Map(allTypes.map((t) => [t.typeId, t.typeName]));
  const sources = parsePlaySources(vod, extra.players);
  const firstPlayHref = vodPlayLink(vod);
  const playCount = sources.reduce((n, s) => n + s.urls.length, 0);
  const hasPlot = vod.vodPlot === 1 || Boolean(vod.vodPlotName?.trim());
  const plotPreview = hasPlot ? parsePlotEpisodes(vod.vodPlotName, vod.vodPlotDetail).slice(0, 2) : [];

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
  const statusLabel = vodSubline(vod);
  const fullDesc = stripTags(vod.vodContent || vod.vodBlurb || "") || "暂无剧情介绍";

  const breadcrumbs: BreadcrumbItem[] = [{ label: "首页", href: "/" }];
  if (parentType) {
    breadcrumbs.push({ label: parentType.typeName, href: `/vod/type/${parentType.typeId}` });
  }
  if (type) {
    breadcrumbs.push({ label: type.typeName, href: `/vod/show/${type.typeId}` });
  }
  breadcrumbs.push({ label: vod.vodName, href: `/vod/detail/${vod.vodId}` });

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs items={breadcrumbs} />

      <section className="relative overflow-hidden rounded-2xl border border-mx-border bg-mx-surface shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <PosterImage
            src={vod.vodPicSlide || vod.vodPic}
            alt=""
            className="h-full w-full scale-110 object-cover opacity-20 blur-2xl dark:opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-mx-surface/95 via-mx-surface/85 to-mx-soft/90" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row gap-5 sm:gap-7 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto md:mx-0 w-44 sm:w-52 lg:w-60 shrink-0">
            <Link
              href={firstPlayHref}
              title={`播放 ${vod.vodName}`}
              className="group relative block aspect-[2/3] overflow-hidden rounded-2xl border border-mx-border bg-mx-soft shadow-lg"
            >
              <PosterImage
                src={vod.vodPic}
                alt={vod.vodName}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
              />
              {vod.vodScore > 0 ? (
                <span className="absolute top-2.5 right-2.5 rounded-lg bg-amber-500/95 px-2 py-0.5 text-xs font-bold text-white shadow-xs">
                  {vod.vodScore.toFixed(1)} 分
                </span>
              ) : null}
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center bg-slate-950/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100 motion-reduce:transition-none"
              >
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-mx-accent text-white shadow-lg ring-4 ring-white/25">
                  <MxIcon name="play" className="h-6 w-6 translate-x-0.5" />
                </span>
              </span>
            </Link>
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-mx-text">
                  {vod.vodName}
                </h1>
                <span className="inline-flex items-center rounded-full border border-mx-accent/30 bg-mx-soft px-3 py-0.5 text-xs font-semibold text-mx-accent">
                  {statusLabel}
                </span>
              </div>
              {vod.vodSub ? (
                <p className="text-sm text-mx-muted">{vod.vodSub}</p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-mx-muted">
              <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                <span>评分：{vod.vodScore > 0 ? `${vod.vodScore.toFixed(1)} 分` : "暂无评分"}</span>
              </span>
              <span className="tabular-nums">{fmtHits(vod.vodHits)} 次播放</span>
              <span>
                更新：
                <time suppressHydrationWarning className="font-medium text-mx-text">
                  {timeAgo(vod.vodTime)}
                </time>
              </span>
              {playCount > 0 ? <span className="tabular-nums">共 {playCount} 集</span> : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {type ? (
                <Link
                  href={`/vod/show/${vod.typeId}`}
                  className="mx-pill px-3 py-1 text-xs font-semibold text-mx-accent"
                >
                  {type.typeName}
                </Link>
              ) : null}
              {vod.vodYear ? (
                <Link
                  href={buildShowTagHref(vod.typeId, "year", vod.vodYear)}
                  className="mx-pill px-3 py-1 text-xs"
                >
                  {vod.vodYear}
                </Link>
              ) : null}
              {areaTags.map((area) => (
                <Link
                  key={area}
                  href={buildShowTagHref(vod.typeId, "area", area)}
                  className="mx-pill px-3 py-1 text-xs"
                >
                  {area}
                </Link>
              ))}
              {langTags.map((lang) => (
                <Link
                  key={lang}
                  href={buildShowTagHref(vod.typeId, "lang", lang)}
                  className="mx-pill px-3 py-1 text-xs"
                >
                  {lang}
                </Link>
              ))}
              {classTags.map((cls) => (
                <Link
                  key={cls}
                  href={buildShowTagHref(vod.typeId, "class", cls)}
                  className="mx-pill px-3 py-1 text-xs"
                >
                  {cls}
                </Link>
              ))}
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs sm:text-sm">
              <div className="flex gap-2 min-w-0">
                <dt className="shrink-0 font-medium text-mx-muted">主演：</dt>
                <dd className="min-w-0 truncate text-mx-text">{vod.vodActor || "未知"}</dd>
              </div>
              <div className="flex gap-2 min-w-0">
                <dt className="shrink-0 font-medium text-mx-muted">导演：</dt>
                <dd className="min-w-0 truncate text-mx-text">{vod.vodDirector || "未知"}</dd>
              </div>
              {vod.vodWriter ? (
                <div className="flex gap-2 min-w-0">
                  <dt className="shrink-0 font-medium text-mx-muted">编剧：</dt>
                  <dd className="min-w-0 truncate text-mx-text">{vod.vodWriter}</dd>
                </div>
              ) : null}
              {vod.vodDuration ? (
                <div className="flex gap-2 min-w-0">
                  <dt className="shrink-0 font-medium text-mx-muted">时长：</dt>
                  <dd className="min-w-0 truncate text-mx-text">{vod.vodDuration}</dd>
                </div>
              ) : null}
            </dl>

            <p className="line-clamp-2 text-xs sm:text-sm leading-relaxed text-mx-muted">
              <span className="font-medium text-mx-text">简介：</span>
              {fullDesc}
              {" "}
              <a href="#desc" className="font-medium text-mx-accent hover:underline">
                展开全文
              </a>
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                href={firstPlayHref}
                className="mx-pill-active min-h-10 px-6 text-sm shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <MxIcon name="play" className="h-4 w-4" />
                <span>立即播放</span>
              </Link>

              {showUser ? (
                <FavButton
                  rid={vod.vodId}
                  loggedIn={Boolean(user)}
                  initialFavorited={Boolean(favRow)}
                />
              ) : null}

              <Link
                href={`/vod/down/${vod.vodId}`}
                className="mx-pill min-h-10 px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <MxIcon name="download" className="h-4 w-4 text-mx-accent" />
                <span>下载</span>
              </Link>

              {hasPlot ? (
                <Link
                  href={`/plot/${vod.vodId}`}
                  className="mx-pill min-h-10 px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                >
                  <MxIcon name="news" className="h-4 w-4 text-mx-accent" />
                  <span>分集剧情</span>
                </Link>
              ) : null}

              <ShareActions
                title={vod.vodName}
                detailPath={`/vod/detail/${vod.vodId}`}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-9 space-y-6 min-w-0">
          <section id="bofy" className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
              <MxIcon name="play" className="h-5 w-5 text-mx-accent" />
              <span>播放列表</span>
            </h2>
            <SourceTabs vodId={vod.vodId} sources={sources} />
          </section>

          <section id="desc" className="mx-card p-4 sm:p-5 space-y-2.5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
              <MxIcon name="info" className="h-5 w-5 text-mx-accent" />
              <span>剧情介绍</span>
            </h2>
            <p className="whitespace-pre-line text-sm leading-7 text-mx-text/90">
              {fullDesc}
            </p>
          </section>

          {hasPlot ? (
            <section className="mx-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
                  <MxIcon name="news" className="h-5 w-5 text-mx-accent" />
                  <span>分集剧情</span>
                </h2>
                <Link
                  href={`/plot/${vod.vodId}`}
                  className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-accent transition-colors hover:border-mx-accent"
                >
                  <span>查看全部剧情</span>
                  <MxIcon name="chevronRight" className="h-3.5 w-3.5" />
                </Link>
              </div>
              {plotPreview.length > 0 ? (
                <ul className="space-y-2.5">
                  {plotPreview.map((ep, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl border border-mx-border bg-mx-soft/50 p-3 text-sm"
                    >
                      <p className="font-semibold text-mx-text">{ep.name}</p>
                      <p className="mt-1 line-clamp-2 text-xs sm:text-sm leading-relaxed text-mx-muted">
                        {stripTags(ep.detail)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          {related.length > 0 ? (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
                  <MxIcon name="fire" className="h-5 w-5 text-mx-accent" />
                  <span>猜你喜欢 / 相关推荐</span>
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
                  <span>影片评论</span>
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
          <AdSlot slot="detailRight" className="my-0" />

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
                榜单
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
  );
}
