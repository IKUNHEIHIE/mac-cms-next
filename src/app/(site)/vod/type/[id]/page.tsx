import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AdSlot from "@/components/site/AdSlot";
import Banner, { type BannerItem } from "@/components/site/Banner";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import VodBreadcrumbs, { type BreadcrumbItem } from "@/components/site/VodBreadcrumbs";
import VodCard from "@/components/site/VodCard";
import { prisma } from "@/lib/db";
import { fillUpTo } from "@/lib/homeData";
import { vodLink, vodSubline } from "@/lib/maccms";
import { getSiteContext } from "@/lib/site";
import { typeSeoFor } from "@/lib/typeSeo";
import { VOD_BANNER_SELECT, typeVodWhere, vodCardSelect } from "@/lib/vodQuery";
import { buildTypeFilterRedirect, parsePositiveId } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

type Params = { id: string };
type Search = Record<string, string | string[] | undefined>;
type BannerRow = Prisma.VodGetPayload<{ select: typeof VOD_BANNER_SELECT }>;

function toChannelBannerItem(v: BannerRow, playlink: number, fallbackTag: string): BannerItem {
  const detailTail = v.vodSub || v.vodActor || v.vodClass || "";
  const statusTag = vodSubline(v);
  return {
    id: v.vodId,
    name: v.vodName,
    pic: (v.vodPicSlide || v.vodPic || "").trim(),
    sub: detailTail ? `[${statusTag}] ${detailTail}` : statusTag,
    link: vodLink(v, playlink),
    tag: v.vodClass?.split(/[,，/\s]+/).find(Boolean) || fallbackTag,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { id } = await params;
  const typeId = parsePositiveId(id);
  if (!typeId) return { title: "影视分类" };

  const type = await prisma.type.findUnique({ where: { typeId } });
  if (!type || type.typeStatus !== 1 || type.typeMid !== 1) return { title: "影视分类" };

  const seo = typeSeoFor(type.typeId, type.typeName);
  return {
    title: type.typeTitle || seo.title,
    description: type.typeDes || seo.description,
    keywords: type.typeKey || seo.keywords,
  };
}

export default async function TypeChannelPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<Search>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const typeId = parsePositiveId(id);
  if (!typeId) notFound();

  const type = await prisma.type.findUnique({ where: { typeId } });
  if (!type || type.typeStatus !== 1 || type.typeMid !== 1) notFound();

  const filterRedirect = buildTypeFilterRedirect(typeId, sp);
  if (filterRedirect) redirect(filterRedirect);

  const [{ settings, types }, children] = await Promise.all([
    getSiteContext(),
    prisma.type.findMany({
      where: { typePid: typeId, typeStatus: 1, typeMid: 1 },
      orderBy: { typeSort: "asc" },
      select: { typeId: true, typeName: true },
    }),
  ]);

  const theme = settings.theme;
  const playlink = Number(theme.playlink) === 1 ? 1 : 0;
  const cardSelect = vodCardSelect(playlink);
  const seo = typeSeoFor(type.typeId, type.typeName);
  const intro = type.typeDes || seo.description;
  const isParent = type.typePid === 0;
  const baseWhere = typeVodWhere(typeId, isParent);

  if (children.length > 0) {
    const bannerEnabled = Number(theme.banner) === 1;
    const slideLevel = Number(theme.slideLevel) || 9;
    const slideNum = Math.max(1, Number(theme.slideNum) || 6);

    const loadBanner = async (): Promise<BannerItem[]> => {
      if (!bannerEnabled) return [];
      const primary = await prisma.vod.findMany({
        where: typeVodWhere(typeId, isParent, { vodLevel: slideLevel }),
        orderBy: { vodTime: "desc" },
        take: slideNum,
        select: VOD_BANNER_SELECT,
      });
      const hasPic = (v: BannerRow) => Boolean((v.vodPicSlide || v.vodPic || "").trim());
      const validPrimary = primary.filter(hasPic);
      let selected = validPrimary;
      if (validPrimary.length < slideNum) {
        const fallback = await prisma.vod.findMany({
          where: baseWhere,
          orderBy: [{ vodHits: "desc" }, { vodTime: "desc" }],
          take: slideNum * 2,
          select: VOD_BANNER_SELECT,
        });
        selected = fillUpTo(validPrimary, fallback.filter(hasPic), slideNum);
        if (selected.length === 0) {
          selected = fillUpTo(primary, fallback, slideNum);
        }
      }
      return selected.map((v) => toChannelBannerItem(v, playlink, type.typeName));
    };

    const [total, bannerItems, hot, childLists] = await Promise.all([
      prisma.vod.count({ where: baseWhere }),
      loadBanner(),
      prisma.vod.findMany({
        where: baseWhere,
        orderBy: [{ vodHitsWeek: "desc" }, { vodHits: "desc" }],
        take: 12,
        select: cardSelect,
      }),
      Promise.all(
        children.map((child) =>
          prisma.vod.findMany({
            where: { vodStatus: 1, typeId: child.typeId },
            orderBy: { vodTime: "desc" },
            take: 12,
            select: cardSelect,
          }),
        ),
      ),
    ]);

    const breadcrumbs: BreadcrumbItem[] = [
      { label: "首页", href: "/" },
      { label: type.typeName, href: `/vod/type/${type.typeId}` },
    ];

    return (
      <>
        <div className="mx-container space-y-4 pt-4 sm:pt-5 pb-3">
          <VodBreadcrumbs items={breadcrumbs} />

          <section className="mx-card p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-bold text-mx-text">
                    {type.typeName}频道
                  </h1>
                  <span className="inline-flex items-center rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs font-medium text-mx-muted tabular-nums">
                    共 <strong className="mx-1 font-semibold text-mx-accent">{total}</strong> 部
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-mx-muted line-clamp-2">{intro}</p>
              </div>

              <Link
                href={`/vod/show/${typeId}`}
                className="mx-pill-active shrink-0 px-4 py-2 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <MxIcon name="filter" className="h-4 w-4" />
                <span>进入全部片库筛选</span>
              </Link>
            </div>

            <nav
              aria-label={`${type.typeName}子分类`}
              className="mx-no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-mx-border pt-3 pb-0.5 sm:flex-wrap"
            >
              {children.map((child) => (
                <Link
                  key={child.typeId}
                  href={`/vod/show/${child.typeId}`}
                  className="mx-pill shrink-0 px-3 py-1 text-xs sm:text-sm"
                >
                  {child.typeName}
                </Link>
              ))}
            </nav>
          </section>
        </div>

        {bannerItems.length > 0 ? <Banner items={bannerItems} /> : null}

        <div className="mx-container space-y-8 sm:space-y-10 py-6">
          {hot.length > 0 ? (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
                  <MxIcon name="fire" className="h-5 w-5 text-mx-accent" />
                  <span>{type.typeName}热播推荐</span>
                </h2>
                <Link
                  href={`/vod/show/${typeId}?by=hits`}
                  className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-surface px-3 py-1 text-xs sm:text-sm font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent"
                >
                  <span>更多热播</span>
                  <MxIcon name="chevronRight" className="h-4 w-4" />
                </Link>
              </div>

              <ul className="mx-no-scrollbar flex gap-3 sm:gap-4 overflow-x-auto pb-2 snap-x snap-proximity">
                {hot.map((v, i) => (
                  <VodCard
                    key={`hot-${v.vodId}`}
                    vod={v}
                    playlink={playlink}
                    num={i + 1}
                    className="w-36 sm:w-44 md:w-48 shrink-0 snap-start"
                  />
                ))}
              </ul>
            </section>
          ) : null}

          <AdSlot slot="list" />

          {children.map((child, idx) => {
            const list = childLists[idx] ?? [];
            if (list.length === 0) return null;

            return (
              <section key={child.typeId} className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
                    <MxIcon name="play" className="h-5 w-5 text-mx-accent" />
                    <span>{child.typeName}</span>
                  </h2>
                  <Link
                    href={`/vod/show/${child.typeId}`}
                    className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-surface px-3 py-1 text-xs sm:text-sm font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent"
                  >
                    <span>更多</span>
                    <span className="sr-only">{child.typeName}</span>
                    <MxIcon name="chevronRight" className="h-4 w-4" />
                  </Link>
                </div>

                <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
                  {list.map((v, i) => (
                    <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
                  ))}
                </ul>
              </section>
            );
          })}

          <section className="mx-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-mx-text">
                探索更多{type.typeName}资源
              </h2>
              <p className="text-xs sm:text-sm text-mx-muted">
                支持按子分类、类型、地区、年份、语言、首字母与热度精准筛选
              </p>
            </div>
            <Link href={`/vod/show/${typeId}`} className="mx-pill-active px-5 py-2.5 text-sm">
              <MxIcon name="filter" className="h-4 w-4" />
              <span>进入全部片库筛选</span>
            </Link>
          </section>
        </div>
      </>
    );
  }

  // Leaf category (no child sub-categories)
  const parentType =
    type.typePid > 0
      ? types.find((t) => t.typeId === type.typePid) ??
        (await prisma.type.findUnique({
          where: { typeId: type.typePid },
          select: { typeId: true, typeName: true },
        }))
      : null;

  const size = 36;
  const [total, hot, list] = await Promise.all([
    prisma.vod.count({ where: baseWhere }),
    prisma.vod.findMany({
      where: baseWhere,
      orderBy: [{ vodHitsWeek: "desc" }, { vodHits: "desc" }],
      take: 12,
      select: cardSelect,
    }),
    prisma.vod.findMany({
      where: baseWhere,
      orderBy: { vodTime: "desc" },
      take: size,
      select: cardSelect,
    }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / size));
  const breadcrumbs: BreadcrumbItem[] = [{ label: "首页", href: "/" }];
  if (parentType) {
    breadcrumbs.push({ label: parentType.typeName, href: `/vod/type/${parentType.typeId}` });
  }
  breadcrumbs.push({ label: type.typeName, href: `/vod/type/${type.typeId}` });

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs items={breadcrumbs} />

      <section className="mx-card flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-mx-text">{type.typeName}</h1>
            <span className="inline-flex items-center rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs font-medium text-mx-muted tabular-nums">
              共 <strong className="mx-1 font-semibold text-mx-accent">{total}</strong> 部
            </span>
          </div>
          <p className="text-xs sm:text-sm text-mx-muted line-clamp-2">{intro}</p>
        </div>

        <Link href={`/vod/show/${typeId}`} className="mx-pill-active shrink-0 px-4 py-2 text-xs sm:text-sm">
          <MxIcon name="filter" className="h-4 w-4" />
          <span>进入片库筛选</span>
        </Link>
      </section>

      {hot.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
              <MxIcon name="fire" className="h-5 w-5 text-mx-accent" />
              <span>{type.typeName}热播推荐</span>
            </h2>
            <Link
              href={`/vod/show/${typeId}?by=hits`}
              className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-surface px-3 py-1 text-xs sm:text-sm font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent"
            >
              <span>按最热查看</span>
              <MxIcon name="chevronRight" className="h-4 w-4" />
            </Link>
          </div>

          <ul className="mx-no-scrollbar flex gap-3 sm:gap-4 overflow-x-auto pb-2 snap-x snap-proximity">
            {hot.map((v, i) => (
              <VodCard
                key={`hot-${v.vodId}`}
                vod={v}
                playlink={playlink}
                num={i + 1}
                className="w-36 sm:w-44 md:w-48 shrink-0 snap-start"
              />
            ))}
          </ul>
        </section>
      ) : null}

      <AdSlot slot="list" />

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
            <MxIcon name="clock" className="h-5 w-5 text-mx-accent" />
            <span>最新{type.typeName}</span>
          </h2>
          <Link
            href={`/vod/show/${typeId}`}
            className="text-xs sm:text-sm font-medium text-mx-accent hover:underline underline-offset-4"
          >
            高级筛选 →
          </Link>
        </div>

        {list.length > 0 ? (
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {list.map((v, i) => (
              <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
            ))}
          </ul>
        ) : (
          <div className="mx-card py-12 px-4 text-center text-sm text-mx-muted">
            该分类暂无影片资源
          </div>
        )}

        <Pagination page={1} pageCount={pageCount} basePath={`/vod/show/${typeId}`} />
      </section>
    </div>
  );
}
