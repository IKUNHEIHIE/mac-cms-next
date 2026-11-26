import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { formatWebsiteHost, parseInt32Id } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits, safeHref, stripTags } from "@/lib/maccms";
import { safeHtml } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const websiteId = parseInt32Id(id);
  if (!websiteId) return { title: "网址详情" };

  const site = await prisma.website.findUnique({ where: { websiteId } });
  if (!site) return { title: "网址详情" };

  return {
    title: site.websiteName || "网址详情",
    description: stripTags(site.websiteBlurb || site.websiteContent || "").slice(0, 120),
  };
}

export default async function WebsiteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const websiteId = parseInt32Id(id);
  if (!websiteId) notFound();

  const site = await prisma.website.findUnique({ where: { websiteId } });
  if (!site) notFound();

  const jumpUrl = safeHref(site.websiteJumpurl, "");
  const isExternal = Boolean(jumpUrl && /^https?:\/\//i.test(jumpUrl));
  const host = formatWebsiteHost(site.websiteJumpurl);

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "网址导航", href: "/website" },
          { label: site.websiteName, href: `/website/${site.websiteId}` },
        ]}
      />

      <section className="mx-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6">
          <div className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-2xl border border-mx-border bg-mx-soft shadow-xs">
            <PosterImage
              src={site.websiteLogo || site.websitePic}
              alt={site.websiteName}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold text-mx-text">
                  {site.websiteName}
                </h1>
                {site.websiteArea ? (
                  <span className="rounded-full border border-mx-border bg-mx-soft px-2.5 py-0.5 text-xs text-mx-accent">
                    {site.websiteArea}
                  </span>
                ) : null}
                {site.websiteLang ? (
                  <span className="rounded-full border border-mx-border bg-mx-soft px-2.5 py-0.5 text-xs text-mx-muted">
                    {site.websiteLang}
                  </span>
                ) : null}
              </div>

              <p className="text-sm text-mx-muted">
                {stripTags(site.websiteBlurb || site.websiteRemarks || "") || "暂无站点简介"}
              </p>

              <p className="flex flex-wrap items-center gap-3 text-xs text-mx-muted">
                {host ? <span>域名：{host}</span> : null}
                <span className="tabular-nums">{fmtHits(site.websiteHits)} 次访问</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {jumpUrl ? (
                isExternal ? (
                  <a
                    href={jumpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mx-pill-active min-h-10 px-5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                  >
                    <MxIcon name="globe" className="h-4 w-4" />
                    <span>访问网站</span>
                  </a>
                ) : (
                  <Link
                    href={jumpUrl}
                    className="mx-pill-active min-h-10 px-5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                  >
                    <MxIcon name="globe" className="h-4 w-4" />
                    <span>访问网站</span>
                  </Link>
                )
              ) : (
                <span
                  aria-disabled="true"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-mx-border bg-mx-soft/50 px-5 py-2 text-sm font-medium text-mx-muted cursor-not-allowed select-none"
                >
                  <MxIcon name="globe" className="h-4 w-4" />
                  <span>暂无有效访问地址</span>
                </span>
              )}

              <Link href="/website" className="mx-pill min-h-10 px-4 py-2 text-sm">
                <MxIcon name="back" className="h-4 w-4 text-mx-accent" />
                <span>返回网址导航</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {site.websiteContent?.trim() ? (
        <section className="mx-card p-5 sm:p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
            <MxIcon name="info" className="h-5 w-5 text-mx-accent" />
            <span>站点介绍</span>
          </h2>
          <div
            className="space-y-3 text-sm sm:text-base leading-relaxed text-mx-text break-words [&_p]:leading-relaxed [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-xl [&_a]:text-mx-accent [&_a]:underline [&_a]:underline-offset-4"
            dangerouslySetInnerHTML={{ __html: safeHtml(site.websiteContent) }}
          />
        </section>
      ) : null}
    </div>
  );
}
