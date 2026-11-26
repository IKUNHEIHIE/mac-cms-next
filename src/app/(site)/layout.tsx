import type { Metadata } from "next";
import "./mxone.css";
import { getExtra, isRequestBlocked } from "@/lib/extraSettings";
import { getSettings } from "@/lib/settings";
import { getSiteContext } from "@/lib/site";
import FloatingToolbar from "@/components/site/FloatingToolbar";
import MaintenanceView from "@/components/site/MaintenanceView";
import MobileBottomNav from "@/components/site/MobileBottomNav";
import MxThemeScript from "@/components/site/MxThemeScript";
import NoticeModal from "@/components/site/NoticeModal";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getSiteContext();
  return {
    title: { default: settings.site.site_name, template: `%s - ${settings.site.site_name}` },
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

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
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

  if (Number(settings.site.site_status) === 0) {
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
        {children}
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
