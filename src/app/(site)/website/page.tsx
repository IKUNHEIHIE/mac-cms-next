import type { Metadata } from "next";
import Link from "next/link";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { formatWebsiteHost, parsePageQuery } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { stripTags } from "@/lib/maccms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "网址导航" };

export default async function WebsitePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const sp = await searchParams;
  const page = parsePageQuery(sp.page);
  const size = 48;

  const [total, sites] = await Promise.all([
    prisma.website.count({ where: { websiteStatus: 1 } }),
    prisma.website.findMany({
      where: { websiteStatus: 1 },
      orderBy: [{ websiteSort: "asc" }, { websiteId: "desc" }],
      skip: (page - 1) * size,
      take: size,
    }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / size));

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "网址导航", href: "/website" },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
            <MxIcon name="globe" className="h-6 w-6 text-mx-accent" />
            <span>网址导航</span>
          </h1>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-accent tabular-nums">
            共 {total} 个站点
          </span>
        </div>
        <p className="text-xs sm:text-sm text-mx-muted">
          收录常用影视资讯、工具与相关站点导航索引。
        </p>
      </section>

      {sites.length === 0 ? (
        <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
          <MxIcon name="globe" className="h-9 w-9 text-mx-muted" />
          <p className="text-base font-semibold text-mx-text">暂无收录网址</p>
          <Link href="/" className="mx-pill-active px-5 py-2 text-sm">
            返回首页
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {sites.map((s) => {
            const host = formatWebsiteHost(s.websiteJumpurl);
            const summary = stripTags(s.websiteBlurb || s.websiteRemarks || "");
            return (
              <li key={s.websiteId} className="list-none min-w-0">
                <Link
                  href={`/website/${s.websiteId}`}
                  className="mx-card group flex items-center gap-3.5 p-4 hover:border-mx-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                >
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-mx-border bg-mx-soft">
                    <PosterImage
                      src={s.websiteLogo || s.websitePic}
                      alt={s.websiteName}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="truncate text-sm sm:text-base font-semibold text-mx-text transition-colors group-hover:text-mx-accent">
                      {s.websiteName}
                    </h2>
                    <p className="truncate text-xs text-mx-muted">
                      {summary || host || "查看站点详情"}
                    </p>
                  </div>
                  <MxIcon
                    name="chevronRight"
                    className="h-4 w-4 shrink-0 text-mx-muted transition-transform group-hover:translate-x-0.5 group-hover:text-mx-accent"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination page={page} pageCount={pageCount} basePath="/website" />
    </div>
  );
}
