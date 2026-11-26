import type { Metadata } from "next";
import Link from "next/link";
import MxIcon from "@/components/site/MxIcon";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import { safeHref } from "@/lib/maccms";
import { getSiteContext } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "管理入口" };

export default async function LabelAdminPage() {
  const { settings } = await getSiteContext();
  const adminHref = safeHref(settings.site.adminPath, "/admin");

  return (
    <div className="mx-container space-y-6 py-8 sm:py-12">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "站点管理", href: "/label/admin" },
        ]}
      />

      <section className="mx-card mx-auto max-w-lg p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-mx-soft text-mx-accent">
          <MxIcon name="user" className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-bold text-mx-text">站点管理入口</h1>
          <p className="text-sm leading-relaxed text-mx-muted">
            {settings.site.site_name} 管理后台支持维护站点设置、分类导航、影片资源、专题资讯及留言审核。
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            href={adminHref}
            className="mx-pill-active min-h-10 px-6 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <span>进入管理后台</span>
            <MxIcon name="chevronRight" className="h-4 w-4" />
          </Link>
          <Link
            href="/"
            className="mx-pill min-h-10 px-5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <MxIcon name="home" className="h-4 w-4 text-mx-accent" />
            <span>返回首页</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
