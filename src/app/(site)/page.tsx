import Link from "next/link";
import type { ReactNode } from "react";
import AdSlot from "@/components/site/AdSlot";
import Banner from "@/components/site/Banner";
import MxIcon, { type MxIconName } from "@/components/site/MxIcon";
import NewVodTabs from "@/components/site/NewVodTabs";
import PosterImage from "@/components/site/PosterImage";
import RankList from "@/components/site/RankList";
import VodCard from "@/components/site/VodCard";
import { loadHomeData } from "@/lib/homeData";
import { safeHref, stripTags, timeAgo } from "@/lib/maccms";
import { getSiteContext } from "@/lib/site";

export const dynamic = "force-dynamic";

function resolveTypeIcon(typeName: string, typeEn?: string): MxIconName {
  const key = `${typeName} ${typeEn || ""}`.toLowerCase();
  if (key.includes("电影") || key.includes("movie") || key.includes("dianying")) return "movie";
  if (key.includes("剧") || key.includes("tv") || key.includes("lianxuju")) return "tv";
  if (key.includes("综艺") || key.includes("variety") || key.includes("zongyi")) return "variety";
  if (key.includes("动漫") || key.includes("anime") || key.includes("dongman")) return "anime";
  if (key.includes("体育") || key.includes("sports") || key.includes("tiyu")) return "sports";
  if (key.includes("资讯") || key.includes("新闻") || key.includes("news")) return "news";
  return "play";
}

function SectionHeader({
  icon,
  title,
  moreHref,
  moreLabel = "更多",
  extra,
  rightExtra,
}: {
  icon: MxIconName;
  title: string;
  moreHref?: string;
  moreLabel?: string;
  extra?: ReactNode;
  rightExtra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
        <h2 className="flex shrink-0 items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
          <MxIcon name={icon} className="h-5 w-5 text-mx-accent" />
          <span>{title}</span>
        </h2>
        {extra}
      </div>

      {rightExtra || moreHref ? (
        <div className="flex shrink-0 items-center gap-2">
          {rightExtra}
          {moreHref ? (
            <Link
              href={safeHref(moreHref, "/vod/show")}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-mx-border bg-mx-surface px-3 py-1 text-xs sm:text-sm font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              <span>{moreLabel}</span>
              <span className="sr-only">{title}</span>
              <MxIcon name="chevronRight" className="h-4 w-4" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default async function HomePage() {
  const { settings, types, navTypes } = await getSiteContext();
  const data = await loadHomeData(settings, types);
  const { site, theme } = settings;
  const playlink = Number(theme.playlink) === 1 ? 1 : 0;
  const showUser = Number(site.user_status) === 1;
  const showBanner = Number(theme.banner) === 1 && data.bannerItems.length > 0;
  const showInlineNotice = Number(theme.popupNotice) === 0 && Boolean(theme.notice?.trim());
  const showRankSide = Number(theme.showRankSide) === 1;
  const hotTags = (site.search_hot || "")
    .split(/[,，\r\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6);
  const hotTitle = theme.hotTitle || "热播推荐";

  return (
    <>
      <h1 className="sr-only">{site.site_name} - 首页</h1>

      {showBanner ? <Banner items={data.bannerItems} /> : null}

      <div className="mx-container space-y-8 sm:space-y-10 pt-5 sm:pt-6">
        {showInlineNotice ? (
          <div className="mx-card flex items-center gap-3 border-mx-accent/30 bg-mx-soft/75 px-4 py-3 text-sm text-mx-text">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-mx-accent text-white">
              <MxIcon name="info" className="h-4 w-4" />
            </span>
            <p className="min-w-0 flex-1 leading-relaxed">
              <strong className="mr-1.5 font-semibold text-mx-accent">公告：</strong>
              <span>{theme.notice.trim()}</span>
            </p>
          </div>
        ) : null}

        <section className="mx-card p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="频道快捷导航"
              className="mx-no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5"
            >
              {navTypes.map((t) => (
                <Link
                  key={t.typeId}
                  href={`/vod/type/${t.typeId}`}
                  className="mx-pill shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                >
                  <MxIcon
                    name={resolveTypeIcon(t.typeName, t.typeEn)}
                    className="h-4 w-4 text-mx-accent"
                  />
                  <span>{t.typeName}</span>
                </Link>
              ))}
            </nav>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href="/vod/show"
                className="mx-pill text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <MxIcon name="filter" className="h-4 w-4 text-mx-accent" />
                <span>片库</span>
              </Link>
              <Link
                href="/label/rank"
                className="mx-pill text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <MxIcon name="rank" className="h-4 w-4 text-mx-accent" />
                <span>排行榜</span>
              </Link>
              {showUser ? (
                <Link
                  href="/user"
                  className="mx-pill text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                >
                  <MxIcon name="user" className="h-4 w-4 text-mx-accent" />
                  <span>会员中心</span>
                </Link>
              ) : null}
            </div>
          </div>

          {hotTags.length > 0 ? (
            <div className="hidden sm:flex flex-wrap items-center gap-2 border-t border-mx-border pt-2.5 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-mx-muted">
                <MxIcon name="fire" className="h-3.5 w-3.5 text-mx-accent" />
                <span>热搜：</span>
              </span>
              {hotTags.map((tag) => (
                <Link
                  key={tag}
                  href={`/vod/search?wd=${encodeURIComponent(tag)}`}
                  className="rounded-full bg-mx-soft/80 px-2.5 py-1 text-mx-text transition-colors hover:bg-mx-soft hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                >
                  {tag}
                </Link>
              ))}
            </div>
          ) : null}
        </section>

        {data.hot.length > 0 ? (
          <section className="space-y-4">
            <SectionHeader
              icon="fire"
              title={hotTitle}
              moreHref="/label/rank"
              extra={
                data.hotLinks.length > 0 ? (
                  <div className="hidden lg:flex min-w-0 items-center gap-2 overflow-hidden text-xs text-mx-muted">
                    {data.hotLinks.map((item, idx) => (
                      <span key={item.vodId} className="inline-flex min-w-0 items-center gap-2">
                        {idx > 0 ? (
                          <span aria-hidden="true" className="h-3 w-px shrink-0 bg-mx-border" />
                        ) : null}
                        <Link
                          href={safeHref(item.href, `/vod/detail/${item.vodId}`)}
                          title={item.vodName}
                          className="max-w-[9.5rem] truncate transition-colors hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-mx-accent rounded"
                        >
                          {item.vodName}
                        </Link>
                      </span>
                    ))}
                  </div>
                ) : null
              }
              rightExtra={
                data.todayCount !== null ? (
                  <Link
                    href="/map"
                    className="inline-flex items-center gap-1.5 rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-text transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                  >
                    <span>今日更新</span>
                    <strong className="font-bold text-mx-accent tabular-nums">
                      {data.todayCount}
                    </strong>
                    <span>部</span>
                  </Link>
                ) : null
              }
            />

            <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
              {data.hot.map((v, i) => (
                <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
              ))}
            </ul>
          </section>
        ) : null}

        <AdSlot slot="home" />

        {Number(theme.showYugao) === 1 && data.yugao.length > 0 ? (
          <section className="space-y-4">
            <SectionHeader
              icon="movie"
              title={data.yugaoTitle}
              moreHref={data.yugaoMoreHref}
              moreLabel="查看更多"
            />

            <ul className="mx-no-scrollbar flex gap-3 sm:gap-4 overflow-x-auto pb-2 snap-x snap-proximity">
              {data.yugao.map((v, i) => (
                <VodCard
                  key={v.vodId}
                  vod={v}
                  playlink={playlink}
                  num={i + 1}
                  className="w-36 sm:w-44 md:w-48 shrink-0 snap-start"
                />
              ))}
            </ul>
          </section>
        ) : null}

        {data.sections.map(({ type, list, rank }) => {
          if (list.length === 0 && rank.length === 0) return null;
          const hasRank = showRankSide && rank.length > 0;
          const typeIcon = resolveTypeIcon(type.typeName, type.typeEn);

          return (
            <section key={type.typeId}>
              <div
                className={
                  hasRank
                    ? "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                    : "space-y-4"
                }
              >
                <div className={hasRank ? "lg:col-span-9 space-y-4" : "space-y-4"}>
                  <SectionHeader
                    icon={typeIcon}
                    title={type.typeName}
                    moreHref={`/vod/type/${type.typeId}`}
                  />

                  <ul
                    className={
                      hasRank
                        ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4"
                        : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4"
                    }
                  >
                    {list.map((v, i) => (
                      <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
                    ))}
                  </ul>
                </div>

                {hasRank ? (
                  <aside className="lg:col-span-3 mx-card p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-mx-border pb-2.5">
                      <h3 className="flex items-center gap-2 text-base font-bold text-mx-text">
                        <MxIcon name="rank" className="h-4 w-4 text-mx-accent" />
                        <span>{type.typeName}热播榜</span>
                      </h3>
                      <Link
                        href={`/vod/show/${type.typeId}?by=hits`}
                        className="text-xs font-medium text-mx-muted transition-colors hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-mx-accent rounded"
                      >
                        完整榜单
                      </Link>
                    </div>
                    <RankList items={rank} playlink={playlink} />
                  </aside>
                ) : null}
              </div>
            </section>
          );
        })}

        {Number(theme.showTopicHome) === 1 && data.topics.length > 0 ? (
          <section className="space-y-4">
            <SectionHeader icon="topic" title="精选专题" moreHref="/topic" />

            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.topics.map((t) => (
                <li key={t.topicId} className="list-none min-w-0">
                  <Link
                    href={`/topic/${t.topicId}`}
                    className="mx-card group block overflow-hidden hover:border-mx-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-mx-soft">
                      <PosterImage
                        src={t.topicPicSlide || t.topicPic || t.topicPicThumb}
                        alt={t.topicName}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                      />
                      {t.topicRemarks ? (
                        <span className="absolute top-2 right-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                          {t.topicRemarks}
                        </span>
                      ) : null}
                    </div>
                    <div className="p-3.5 space-y-1">
                      <p className="truncate text-sm font-semibold text-mx-text transition-colors group-hover:text-mx-accent">
                        {t.topicName}
                      </p>
                      {stripTags(t.topicBlurb || t.topicSub) ? (
                        <p className="line-clamp-1 text-xs text-mx-muted">
                          {stripTags(t.topicBlurb || t.topicSub)}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {Number(theme.showArtHome) === 1 && data.arts.length > 0 ? (
          <section className="space-y-4">
            <SectionHeader
              icon="news"
              title="影视资讯"
              moreHref={`/art/type/${theme.articleTypeId || 5}`}
            />

            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.arts.map((a) => (
                <li key={a.artId} className="list-none min-w-0">
                  <Link
                    href={`/art/detail/${a.artId}`}
                    className="mx-card group flex items-center gap-3.5 p-3 hover:border-mx-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                  >
                    <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-mx-soft">
                      <PosterImage
                        src={a.artPicThumb || a.artPic}
                        alt={a.artName}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug text-mx-text transition-colors group-hover:text-mx-accent">
                        {a.artName}
                      </p>
                      {stripTags(a.artBlurb) ? (
                        <p className="line-clamp-1 text-xs text-mx-muted">
                          {stripTags(a.artBlurb)}
                        </p>
                      ) : null}
                      <p className="text-[11px] text-mx-muted">
                        <time suppressHydrationWarning>{timeAgo(a.artTime)}</time>
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {Number(theme.showNewTabs) === 1 && data.newTabs.length > 0 ? (
          <NewVodTabs tabs={data.newTabs} playlink={playlink} />
        ) : null}

        {data.links.length > 0 ? (
          <section className="mx-card p-4 sm:p-5 space-y-3">
            <SectionHeader icon="globe" title="友情链接" />
            <ul className="flex flex-wrap gap-2">
              {data.links.map((l) => {
                const href = safeHref(l.linkUrl);
                const isExternal = /^https?:\/\//i.test(href);
                return (
                  <li key={l.linkId} className="list-none">
                    <a
                      href={href}
                      target={isExternal ? "_blank" : undefined}
                      rel={isExternal ? "noopener noreferrer" : undefined}
                      className="mx-pill text-xs py-1 px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                    >
                      {l.linkName}
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
