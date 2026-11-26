import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { prisma } from "@/lib/db";
import { fmtHits, stripTags, timeAgo } from "@/lib/maccms";
import { getSiteContext } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "影视资讯" };

export default async function ArtIndexPage() {
  const [{ settings }, artTypes] = await Promise.all([
    getSiteContext(),
    prisma.type.findMany({
      where: { typeStatus: 1, typeMid: 2 },
      orderBy: { typeSort: "asc" },
      select: { typeId: true, typeName: true },
    }),
  ]);

  const preferredId = Number(settings.theme.articleTypeId) || 5;
  const target = artTypes.find((t) => t.typeId === preferredId) ?? artTypes[0];
  if (target) {
    redirect(`/art/type/${target.typeId}`);
  }

  const list = await prisma.art.findMany({
    where: { artStatus: 1 },
    orderBy: { artTime: "desc" },
    take: 24,
  });

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "影视资讯", href: "/art" },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
            <MxIcon name="news" className="h-6 w-6 text-mx-accent" />
            <span>影视资讯</span>
          </h1>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-muted">
            共 {list.length} 篇文章
          </span>
        </div>
        <p className="text-sm text-mx-muted">
          汇总近期热门影视看点、新片快讯与追剧指南。
        </p>
      </section>

      {list.length === 0 ? (
        <div className="mx-card flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
          <MxIcon name="news" className="h-9 w-9 text-mx-muted" />
          <p className="text-base font-semibold text-mx-text">暂无资讯文章</p>
          <Link href="/" className="mx-pill-active px-5 py-2 text-sm">
            返回首页
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((a) => (
            <li key={a.artId} className="list-none min-w-0">
              <Link
                href={`/art/detail/${a.artId}`}
                className="mx-card group flex gap-4 p-4 hover:border-mx-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <div className="relative h-24 w-36 shrink-0 overflow-hidden rounded-xl border border-mx-border bg-mx-soft">
                  <PosterImage
                    src={a.artPicThumb || a.artPic}
                    alt={a.artName}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <h2 className="line-clamp-2 text-sm sm:text-base font-semibold text-mx-text transition-colors group-hover:text-mx-accent">
                    {a.artName}
                  </h2>
                  {stripTags(a.artBlurb) ? (
                    <p className="line-clamp-2 text-xs text-mx-muted">
                      {stripTags(a.artBlurb)}
                    </p>
                  ) : null}
                  <p className="flex items-center gap-3 text-[11px] text-mx-muted">
                    <time suppressHydrationWarning>{timeAgo(a.artTime)}</time>
                    <span>{fmtHits(a.artHits)} 阅读</span>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
