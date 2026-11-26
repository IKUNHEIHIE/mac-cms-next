import type { Metadata } from "next";
import Link from "next/link";
import "../(site)/mxone.css";
import FloatingToolbar from "@/components/site/FloatingToolbar";
import MaintenanceView from "@/components/site/MaintenanceView";
import MobileBottomNav from "@/components/site/MobileBottomNav";
import MxIcon from "@/components/site/MxIcon";
import MxThemeScript from "@/components/site/MxThemeScript";
import NoticeModal from "@/components/site/NoticeModal";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { getExtra, isRequestBlocked } from "@/lib/extraSettings";
import { getSettings } from "@/lib/settings";
import { getSiteContext } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getSiteContext();
  return {
    title: {
      default: `会员中心 - ${settings.site.site_name}`,
      template: `%s - ${settings.site.site_name}`,
    },
    description: settings.site.site_description,
    keywords: settings.site.site_keywords,
    icons: { icon: "/theme/mxone/favicon.svg" },
  };
}

function parseExtraDomains(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[\r\n,，]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  if (await isRequestBlocked()) {
    const [settings, extra] = await Promise.all([getSettings(), getExtra()]);
    return (
      <>
        <MxThemeScript defaultMode={settings.theme.defaultMode} />
        <MaintenanceView
          mode="blocked"
          siteName={settings.site.site_name}
          notice={extra.safety.notice}
          email={settings.site.site_email}
        />
      </>
    );
  }

  const [{ settings, navTypes }, extra] = await Promise.all([getSiteContext(), getExtra()]);

  if (Number(settings.site.site_status) !== 1) {
    return (
      <>
        <MxThemeScript defaultMode={settings.theme.defaultMode} />
        <MaintenanceView
          mode="maintenance"
          siteName={settings.site.site_name}
          notice={settings.theme.notice}
          email={settings.site.site_email}
        />
      </>
    );
  }

  const extraDomains = parseExtraDomains(extra.domain.extraDomains);
  const showMobileNav = Number(settings.theme.showMobileBottomNav) === 1;
  const memberEnabled = Number(settings.site.user_status) === 1;

  return (
    <>
      <MxThemeScript defaultMode={settings.theme.defaultMode} />
      <a
        href="#mx-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-mx-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        跳至主要内容
      </a>
      <SiteHeader
        site={settings.site}
        theme={settings.theme}
        types={navTypes.map((t) => ({ typeId: t.typeId, typeName: t.typeName }))}
        extraDomains={extraDomains}
        mobileUrl={extra.domain.mobileUrl || ""}
      />
      <main id="mx-main-content" className="min-h-screen pt-16">
        {memberEnabled ? (
          children
        ) : (
          <div className="mx-container py-12 sm:py-16 flex justify-center">
            <section
              aria-labelledby="mx-member-closed-title"
              className="mx-card w-full max-w-lg p-7 sm:p-9 text-center space-y-5"
            >
              <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-mx-border bg-mx-soft text-mx-accent">
                <MxIcon name="user" className="h-7 w-7" />
              </div>
              <div className="space-y-2">
                <span className="inline-flex items-center rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-semibold text-mx-accent">
                  功能提示
                </span>
                <h1
                  id="mx-member-closed-title"
                  className="text-xl sm:text-2xl font-bold tracking-tight text-mx-text"
                >
                  会员中心暂未开放
                </h1>
              </div>
              <p className="text-sm leading-relaxed text-mx-muted">
                站点当前已关闭会员登录与注册功能，您仍可正常浏览站点影视、专题与资讯内容。
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href="/"
                  className="mx-pill-active min-h-10 px-5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                >
                  <MxIcon name="home" className="h-4 w-4" />
                  <span>返回首页</span>
                </Link>
                <Link
                  href="/vod/show"
                  className="mx-pill min-h-10 px-5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                >
                  <MxIcon name="movie" className="h-4 w-4 text-mx-accent" />
                  <span>浏览片库</span>
                </Link>
              </div>
            </section>
          </div>
        )}
      </main>
      <SiteFooter site={settings.site} theme={settings.theme} />
      {showMobileNav ? (
        <MobileBottomNav
          types={navTypes.slice(0, 4).map((t) => ({
            typeId: t.typeId,
            typeName: t.typeName,
            typeEn: t.typeEn,
          }))}
          userStatus={settings.site.user_status}
        />
      ) : null}
      <FloatingToolbar
        defaultMode={settings.theme.defaultMode}
        hasMobileNav={showMobileNav}
      />
      <NoticeModal
        popupNotice={settings.theme.popupNotice}
        notice={settings.theme.notice}
        siteName={settings.site.site_name}
      />
    </>
  );
}
