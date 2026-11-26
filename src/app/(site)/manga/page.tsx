import type { Metadata } from "next";
import Link from "next/link";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { parsePageQuery } from "@/lib/auxContent";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "漫画频道" };

export default async function MangaPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const sp = await searchParams;
  const page = parsePageQuery(sp.page);
  const size = 36;

  const [total, list] = await Promise.all([
    prisma.manga.count({ where: { mangaStatus: 1 } }),
    prisma.manga.findMany({
      where: { mangaStatus: 1 },
      orderBy: { mangaTime: "desc" },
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
          { label: "漫画频道", href: "/manga" },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
            <MxIcon name="anime" className="h-6 w-6 text-mx-accent" />
            <span>漫画频道</span>
          </h1>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-accent tabular-nums">
            共 {total} 部漫画
          </span>
        </div>
        <p className="text-xs sm:text-sm text-mx-muted">
          汇总精选连载与完结漫画，点击封面查看简介与章节目录。
        </p>
      </section>

      {list.length === 0 ? (
        <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
          <MxIcon name="anime" className="h-9 w-9 text-mx-muted" />
          <p className="text-base font-semibold text-mx-text">暂无漫画资源</p>
          <Link href="/" className="mx-pill-active px-5 py-2 text-sm">
            返回首页
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
          {list.map((m) => (
            <li key={m.mangaId} className="list-none min-w-0">
              <Link
                href={`/manga/${m.mangaId}`}
                className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-mx-border bg-mx-soft shadow-xs transition-[border-color,box-shadow] duration-200 group-hover:border-mx-accent/60 group-hover:shadow-md">
                  <PosterImage
                    src={m.mangaPicThumb || m.mangaPic}
                    alt={m.mangaName}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                  />
                  <span className="absolute top-2 right-2 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                    {m.mangaRemarks || `${m.mangaTotal}话`}
                  </span>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent"
                  />
                  {m.mangaSerial ? (
                    <span className="absolute bottom-2 left-2 rounded bg-white/15 px-1.5 py-0.5 text-[11px] text-white backdrop-blur-xs">
                      {m.mangaSerial}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 truncate text-sm font-semibold text-mx-text transition-colors group-hover:text-mx-accent">
                  {m.mangaName}
                </p>
                <p className="mt-0.5 truncate text-xs text-mx-muted">
                  {m.mangaAuthor || "未知作者"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} pageCount={pageCount} basePath="/manga" />
    </div>
  );
}
