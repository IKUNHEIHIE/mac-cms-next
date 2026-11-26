import Link from "next/link";
import type { SiteConfig, ThemeConfig } from "@/lib/settings";

export type SiteFooterProps = {
  site: SiteConfig;
  theme: ThemeConfig;
};

const FOOTER_LINKS: { href: string; label: string; external?: boolean }[] = [
  { href: "/label/shengming", label: "免责声明" },
  { href: "/label/rank", label: "排行榜" },
  { href: "/map", label: "最新更新" },
  { href: "/vod/show", label: "影片片库" },
  { href: "/gbook", label: "留言求片" },
  { href: "/rss", label: "RSS 订阅", external: true },
];

function isValidEmail(email: string | undefined): email is string {
  return Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));
}

/**
 * MXone sky-blue/dark responsive site footer with sitemap links, ICP & contact info,
 * and bottom padding clearing the mobile bottom navigation bar.
 */
export default function SiteFooter({ site, theme }: SiteFooterProps) {
  const year = new Date().getFullYear();
  const hasMobileNav = Number(theme.showMobileBottomNav) === 1;
  const footNote = (theme.footText || site.site_description || "").trim();
  const icp = (site.site_icp || "").trim();
  const email = (site.site_email || "").trim();

  return (
    <footer
      className={[
        "mt-12 border-t border-mx-border bg-mx-surface/85 pt-8 text-mx-muted",
        hasMobileNav ? "pb-24 md:pb-10" : "pb-10",
      ].join(" ")}
    >
      <div className="mx-container space-y-5 text-center">
        <nav aria-label="页脚站点地图" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
          {FOOTER_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
              className="font-medium text-mx-text transition-colors hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent rounded"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {footNote ? (
          <p className="mx-auto max-w-2xl text-xs sm:text-sm leading-relaxed text-mx-muted">
            {footNote}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-mx-muted">
          <span>
            &copy; {year} {site.site_name}
          </span>
          {icp ? <span>{icp}</span> : null}
          {isValidEmail(email) ? (
            <a
              href={`mailto:${email}`}
              className="hover:text-mx-accent underline underline-offset-4 transition-colors"
            >
              联系邮箱：{email}
            </a>
          ) : email ? (
            <span>联系邮箱：{email}</span>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
