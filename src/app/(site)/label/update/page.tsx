import type { Metadata } from "next";
import Link from "next/link";
import MxIcon from "@/components/site/MxIcon";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import VodCard from "@/components/site/VodCard";
import { prisma } from "@/lib/db";
import { getSiteContext } from "@/lib/site";
import { vodCardSelect } from "@/lib/vodQuery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "最新更新" };

export default async function LabelUpdatePage() {
  const { settings } = await getSiteContext();
  const playlink = Number(settings.theme.playlink) === 1 ? 1 : 0;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const todayStart = Math.floor(now.getTime() / 1000);

  const [todayCount, list] = await Promise.all([
    prisma.vod.count({ where: { vodStatus: 1, vodTime: { gte: todayStart } } }),
    prisma.vod.findMany({
      where: { vodStatus: 1 },
      orderBy: { vodTime: "desc" },
      take: 60,
      select: vodCardSelect(playlink),
    }),
  ]);

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "最新更新", href: "/label/update" },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
              <MxIcon name="clock" className="h-6 w-6 text-mx-accent" />
              <span>最新更新</span>
            </h1>
            <p className="text-xs sm:text-sm text-mx-muted">
              实时同步最新入库与更新集数的影视内容，展示最近 60 部影片。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-accent tabular-nums">
              今日更新 {todayCount} 部
            </span>
            <Link href="/map" className="mx-pill px-3.5 py-1 text-xs sm:text-sm">
              <span>全部更新分页</span>
              <MxIcon name="chevronRight" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {list.length === 0 ? (
        <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
          <MxIcon name="clock" className="h-9 w-9 text-mx-muted" />
          <p className="text-base font-semibold text-mx-text">暂无最新影片</p>
          <Link href="/" className="mx-pill-active px-5 py-2 text-sm">
            返回首页
          </Link>
        </div>
      ) : (
        <section className="space-y-4">
          <h2 className="sr-only">最新更新影片列表</h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {list.map((v, i) => (
              <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
