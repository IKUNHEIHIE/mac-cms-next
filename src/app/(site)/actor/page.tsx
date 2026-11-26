import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { parsePageQuery } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits } from "@/lib/maccms";
import { firstQueryValue } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "演员库" };

const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

export default async function ActorIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; letter?: string | string[] }>;
}) {
  const sp = await searchParams;
  const rawLetter = firstQueryValue(sp.letter).toUpperCase();
  const activeLetter = /^[A-Z]$/.test(rawLetter) ? rawLetter : "";
  const page = parsePageQuery(sp.page);
  const size = 48;

  const where: Prisma.ActorWhereInput = activeLetter
    ? { actorStatus: 1, actorLetter: activeLetter }
    : { actorStatus: 1 };

  const [total, actors] = await Promise.all([
    prisma.actor.count({ where }),
    prisma.actor.findMany({
      where,
      orderBy: { actorHits: "desc" },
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
          { label: "演员库", href: "/actor" },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
              <MxIcon name="user" className="h-6 w-6 text-mx-accent" />
              <span>演员风采</span>
            </h1>
            <p className="text-xs sm:text-sm text-mx-muted">
              按人气热度浏览影视演员档案与参演作品。
            </p>
          </div>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-accent tabular-nums">
            共 {total} 位演员
          </span>
        </div>

        <nav
          aria-label="演员首字母筛选"
          className="mx-no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-mx-border pt-3 pb-0.5"
        >
          <Link
            href="/actor"
            aria-current={!activeLetter ? "true" : undefined}
            className={
              !activeLetter
                ? "mx-pill-active shrink-0 px-3 py-1 text-xs"
                : "mx-pill shrink-0 px-3 py-1 text-xs"
            }
          >
            全部
          </Link>
          {LETTERS.map((ch) => {
            const active = activeLetter === ch;
            return (
              <Link
                key={ch}
                href={`/actor?letter=${ch}`}
                aria-current={active ? "true" : undefined}
                className={
                  active
                    ? "mx-pill-active shrink-0 px-2.5 py-1 text-xs"
                    : "mx-pill shrink-0 px-2.5 py-1 text-xs"
                }
              >
                {ch}
              </Link>
            );
          })}
        </nav>
      </section>

      {actors.length === 0 ? (
        <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
          <MxIcon name="user" className="h-9 w-9 text-mx-muted" />
          <p className="text-base font-semibold text-mx-text">
            {activeLetter ? `暂无首字母 ${activeLetter} 的演员资料` : "暂无演员资料"}
          </p>
          {activeLetter ? (
            <Link href="/actor" className="mx-pill-active px-5 py-2 text-sm">
              查看全部演员
            </Link>
          ) : null}
        </div>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3 sm:gap-4">
          {actors.map((a) => (
            <li key={a.actorId} className="list-none min-w-0">
              <Link
                href={`/actor/${a.actorId}`}
                className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-mx-border bg-mx-soft shadow-xs transition-[border-color,box-shadow] duration-200 group-hover:border-mx-accent/60 group-hover:shadow-md">
                  <PosterImage
                    src={a.actorPic}
                    alt={a.actorName}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                  />
                  {a.actorArea ? (
                    <span className="absolute top-2 right-2 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                      {a.actorArea}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 truncate text-center text-sm font-semibold text-mx-text transition-colors group-hover:text-mx-accent">
                  {a.actorName}
                </p>
                <p className="mt-0.5 truncate text-center text-xs text-mx-muted tabular-nums">
                  {a.actorRemarks || `${fmtHits(a.actorHits)} 人气`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        pageCount={pageCount}
        basePath="/actor"
        query={activeLetter ? { letter: activeLetter } : undefined}
      />
    </div>
  );
}
