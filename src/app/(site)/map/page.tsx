import type { Metadata } from "next";
import Link from "next/link";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import VodCard from "@/components/site/VodCard";
import { parsePageQuery } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { getSiteContext } from "@/lib/site";
import { vodCardSelect } from "@/lib/vodQuery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "站点地图与最新更新" };

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const sp = await searchParams;
  const page = parsePageQuery(sp.page);
  const size = 60;
  const { settings, types } = await getSiteContext();
  const playlink = Number(settings.theme.playlink) === 1 ? 1 : 0;

  const [total, list] = await Promise.all([
    prisma.vod.count({ where: { vodStatus: 1 } }),
    prisma.vod.findMany({
      where: { vodStatus: 1 },
      orderBy: { vodTime: "desc" },
      skip: (page - 1) * size,
      take: size,
      select: vodCardSelect(playlink),
    }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / size));

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "站点地图", href: "/map" },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
              <MxIcon name="globe" className="h-6 w-6 text-mx-accent" />
              <span>站点地图与最新更新</span>
            </h1>
            <p className="text-xs sm:text-sm text-mx-muted">
              全站分类频道、特色栏目快速索引，及按更新时间倒序排列的最新资源片库。
            </p>
          </div>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-accent tabular-nums">
            共 {total} 部影片
          </span>
        </div>

        <nav
          aria-label="全站栏目地图"
          className="flex flex-wrap items-center gap-2 border-t border-mx-border pt-3.5"
        >
          {types.map((t) => (
            <Link key={t.typeId} href={`/vod/type/${t.typeId}`} className="mx-pill px-3 py-1 text-xs">
              {t.typeName}
            </Link>
          ))}
          <Link href="/vod/show" className="mx-pill px-3 py-1 text-xs">
            筛选片库
          </Link>
          <Link href="/label/rank" className="mx-pill px-3 py-1 text-xs">
            排行榜
          </Link>
          <Link href="/label/update" className="mx-pill px-3 py-1 text-xs">
            今日更新
          </Link>
          <Link href="/topic" className="mx-pill px-3 py-1 text-xs">
            影视专题
          </Link>
          <Link href="/art" className="mx-pill px-3 py-1 text-xs">
            影视资讯
          </Link>
          <Link href="/actor" className="mx-pill px-3 py-1 text-xs">
            演员库
          </Link>
          <Link href="/manga" className="mx-pill px-3 py-1 text-xs">
            漫画频道
          </Link>
          <Link href="/website" className="mx-pill px-3 py-1 text-xs">
            网址导航
          </Link>
          <Link href="/gbook" className="mx-pill px-3 py-1 text-xs">
            留言板
          </Link>
          <a href="/rss" target="_blank" rel="noopener noreferrer" className="mx-pill px-3 py-1 text-xs">
            RSS 订阅
          </a>
        </nav>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
            <MxIcon name="clock" className="h-5 w-5 text-mx-accent" />
            <span>最新更新列表</span>
          </h2>
          <span className="text-xs text-mx-muted tabular-nums">
            第 {Math.min(page, pageCount)} / {pageCount} 页
          </span>
        </div>

        {list.length === 0 ? (
          <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
            <MxIcon name="movie" className="h-9 w-9 text-mx-muted" />
            <p className="text-base font-semibold text-mx-text">暂无影片资源</p>
            <Link href="/" className="mx-pill-active px-5 py-2 text-sm">
              返回首页
            </Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {list.map((v, i) => (
              <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
            ))}
          </ul>
        )}

        <Pagination page={page} pageCount={pageCount} basePath="/map" />
      </section>
    </div>
  );
}
