"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { safeHref } from "@/lib/maccms";
import type { SiteConfig, ThemeConfig } from "@/lib/settings";
import DomainModal from "./DomainModal";
import MxIcon from "./MxIcon";
import { attachDialogLightDismiss, CLOSED_BY_ANY_ATTR } from "./NoticeModal";

export type SiteHeaderProps = {
  site: SiteConfig;
  theme: ThemeConfig;
  types: { typeId: number; typeName: string }[];
  extraDomains: string[];
  mobileUrl: string;
};

/**
 * Fixed frosted-glass global header with theme-aware CSS logos, desktop nav,
 * centered search with hot-tags dropdown, domain modal trigger, user shortcut,
 * and native `<dialog>` mobile slide-down menu drawer.
 */
export default function SiteHeader({
  site,
  theme,
  types,
  extraDomains,
  mobileUrl,
}: SiteHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();

  const drawerId = useId();
  const drawerTitleId = useId();
  const searchListboxId = useId();

  const drawerRef = useRef<HTMLDialogElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [domainOpen, setDomainOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const logoLight = safeHref(theme.logoLight, "/theme/mxone/logo-light.svg");
  const logoDark = safeHref(theme.logoDark, "/theme/mxone/logo-dark.svg");
  const hotTags = (site.search_hot || "")
    .split(/[,，\r\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
  const showUser = Number(site.user_status) === 1;

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;
    return attachDialogLightDismiss(drawer);
  }, []);

  useEffect(() => {
    if (!searchFocused) return;
    const onPointerDown = (e: PointerEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [searchFocused]);

  function openDrawer() {
    const drawer = drawerRef.current;
    if (!drawer || drawer.open) return;
    setDrawerOpen(true);
    drawer.showModal();
  }

  function closeDrawer() {
    drawerRef.current?.close();
  }

  function handleSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = query.trim();
    setSearchFocused(false);
    closeDrawer();
    router.push(trimmed ? `/vod/search?wd=${encodeURIComponent(trimmed)}` : "/vod/search");
  }

  const navLinks: { href: string; label: string; active: boolean }[] = [
    { href: "/", label: "首页", active: pathname === "/" },
    ...types.map((t) => ({
      href: `/vod/type/${t.typeId}`,
      label: t.typeName,
      active:
        pathname === `/vod/type/${t.typeId}` ||
        pathname.startsWith(`/vod/type/${t.typeId}/`) ||
        pathname === `/vod/show/${t.typeId}` ||
        pathname.startsWith(`/vod/show/${t.typeId}/`),
    })),
    { href: "/vod/show", label: "片库", active: pathname === "/vod/show" },
    {
      href: "/topic",
      label: "专题",
      active: pathname === "/topic" || pathname.startsWith("/topic/"),
    },
    {
      href: "/art",
      label: "资讯",
      active: pathname === "/art" || pathname.startsWith("/art/"),
    },
  ];

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-40 h-16 border-b border-mx-border bg-mx-surface/85 backdrop-blur-md">
        <div className="mx-container flex h-full items-center gap-2 sm:gap-4">
          <Link
            href="/"
            aria-label={site.site_name || "首页"}
            className="flex shrink-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <img
              src={logoLight}
              alt={site.site_name}
              className="block dark:hidden h-6 max-w-[96px] sm:h-8 sm:max-w-[156px] w-auto object-contain"
            />
            <img
              src={logoDark}
              alt={site.site_name}
              className="hidden dark:block h-6 max-w-[96px] sm:h-8 sm:max-w-[156px] w-auto object-contain"
            />
          </Link>

          <nav aria-label="主导航" className="hidden lg:flex items-center gap-0.5 xl:gap-1 shrink-0">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={[
                  "inline-flex items-center whitespace-nowrap rounded-full px-2.5 xl:px-3 py-1.5 text-[13px] xl:text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent",
                  item.active
                    ? "bg-mx-soft border border-mx-border text-mx-accent font-semibold"
                    : "border border-transparent text-mx-text font-medium hover:bg-mx-soft/70 hover:text-mx-accent",
                ].join(" ")}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div
            ref={searchBoxRef}
            className="relative flex-1 min-w-0 lg:min-w-[160px] max-w-md mx-auto"
            onFocus={() => setSearchFocused(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setSearchFocused(false);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearchFocused(false);
              }
            }}
          >
            <form
              action="/vod/search"
              method="get"
              role="search"
              onSubmit={handleSearchSubmit}
              className="flex h-10 items-center gap-1 rounded-full border border-mx-border bg-mx-soft/80 pl-3 pr-1 sm:pl-3.5 sm:pr-1.5 transition-colors focus-within:border-mx-accent focus-within:bg-mx-surface"
            >
              <input
                type="search"
                name="wd"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索影片、演员、关键词"
                aria-label="搜索影视"
                autoComplete="off"
                className="w-full min-w-0 bg-transparent text-sm text-mx-text placeholder:text-mx-muted focus:outline-none"
              />
              <Link
                href="/label/rank"
                onClick={() => setSearchFocused(false)}
                aria-label="热门排行榜"
                title="热门排行榜"
                className="hidden sm:inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-mx-muted transition-colors hover:bg-mx-soft hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-mx-accent"
              >
                <MxIcon name="rank" className="h-4 w-4" />
              </Link>
              <button
                type="submit"
                aria-label="搜索"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mx-accent text-white transition-colors hover:bg-mx-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
              >
                <MxIcon name="search" className="h-3.5 w-3.5" />
              </button>
            </form>

            {searchFocused ? (
              <div
                id={searchListboxId}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                className="fixed inset-x-4 top-[4.25rem] sm:absolute sm:inset-x-0 sm:top-[calc(100%+0.5rem)] z-50 rounded-2xl border border-mx-border bg-mx-surface p-4 shadow-xl"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-mx-text">
                    <MxIcon name="fire" className="h-3.5 w-3.5 text-mx-accent" />
                    热门搜索
                  </span>
                  <Link
                    href="/label/rank"
                    onClick={() => setSearchFocused(false)}
                    className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-soft px-2.5 py-1 text-xs font-medium text-mx-accent transition-colors hover:border-mx-accent"
                  >
                    <MxIcon name="rank" className="h-3.5 w-3.5" />
                    <span>热播榜单</span>
                  </Link>
                </div>

                {hotTags.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {hotTags.map((tag) => (
                      <Link
                        key={tag}
                        href={`/vod/search?wd=${encodeURIComponent(tag)}`}
                        onClick={() => setSearchFocused(false)}
                        className="mx-pill text-xs py-1 px-3"
                      >
                        {tag}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-mx-muted">输入片名或关键词开始搜索</p>
                )}
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setDomainOpen(true)}
              aria-label="查看最新可用网址"
              title="最新网址"
              className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border border-mx-border bg-mx-soft/80 px-0 sm:px-2.5 text-xs font-semibold text-mx-text transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              <MxIcon name="globe" className="h-4 w-4 text-mx-accent" />
              <span className="hidden sm:inline">网址</span>
            </button>

            {showUser ? (
              <Link
                href="/user"
                aria-label="会员中心"
                title="会员中心"
                className={[
                  "inline-flex min-h-9 min-w-9 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent",
                  pathname.startsWith("/user")
                    ? "border-mx-accent bg-mx-soft text-mx-accent"
                    : "border-mx-border bg-mx-soft/80 text-mx-text hover:border-mx-accent hover:text-mx-accent",
                ].join(" ")}
              >
                <MxIcon name="user" className="h-4 w-4" />
              </Link>
            ) : null}

            <button
              type="button"
              onClick={openDrawer}
              aria-label="打开导航菜单"
              aria-expanded={drawerOpen}
              aria-controls={drawerId}
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full border border-mx-border bg-mx-soft/80 text-mx-text transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent lg:hidden"
            >
              <MxIcon name="menu" className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </header>

      <dialog
        ref={drawerRef}
        id={drawerId}
        {...CLOSED_BY_ANY_ATTR}
        aria-labelledby={drawerTitleId}
        onClose={() => setDrawerOpen(false)}
        className="inset-x-0 top-0 bottom-auto m-0 w-full max-w-none max-h-[85dvh] overflow-y-auto rounded-b-2xl border-b border-mx-border bg-mx-surface p-0 text-mx-text shadow-2xl"
      >
        <div className="mx-container py-4 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-mx-border pb-3">
            <h1 id={drawerTitleId} className="text-base font-bold text-mx-text">
              {site.site_name || "导航菜单"}
            </h1>
            <button
              type="button"
              autoFocus
              onClick={closeDrawer}
              aria-label="关闭导航菜单"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-mx-border bg-mx-soft text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              <MxIcon name="close" className="h-4 w-4" />
            </button>
          </div>

          <nav aria-label="移动端导航" className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                onClick={closeDrawer}
                className={[
                  "flex min-h-10 items-center justify-center rounded-xl border px-3 py-2 text-sm transition-colors",
                  item.active
                    ? "border-mx-accent bg-mx-soft font-semibold text-mx-accent"
                    : "border-mx-border bg-mx-soft/50 font-medium text-mx-text hover:border-mx-accent hover:text-mx-accent",
                ].join(" ")}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/label/rank"
              onClick={closeDrawer}
              className={[
                "flex min-h-10 items-center justify-center rounded-xl border px-3 py-2 text-sm transition-colors",
                pathname === "/label/rank"
                  ? "border-mx-accent bg-mx-soft font-semibold text-mx-accent"
                  : "border-mx-border bg-mx-soft/50 font-medium text-mx-text hover:border-mx-accent hover:text-mx-accent",
              ].join(" ")}
            >
              排行榜
            </Link>
            <Link
              href="/map"
              onClick={closeDrawer}
              className={[
                "flex min-h-10 items-center justify-center rounded-xl border px-3 py-2 text-sm transition-colors",
                pathname === "/map"
                  ? "border-mx-accent bg-mx-soft font-semibold text-mx-accent"
                  : "border-mx-border bg-mx-soft/50 font-medium text-mx-text hover:border-mx-accent hover:text-mx-accent",
              ].join(" ")}
            >
              最新
            </Link>
            <Link
              href="/gbook"
              onClick={closeDrawer}
              className={[
                "flex min-h-10 items-center justify-center rounded-xl border px-3 py-2 text-sm transition-colors",
                pathname === "/gbook"
                  ? "border-mx-accent bg-mx-soft font-semibold text-mx-accent"
                  : "border-mx-border bg-mx-soft/50 font-medium text-mx-text hover:border-mx-accent hover:text-mx-accent",
              ].join(" ")}
            >
              留言
            </Link>
          </nav>

          <div className="flex flex-wrap items-center gap-2 border-t border-mx-border pt-3">
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                setDomainOpen(true);
              }}
              className="mx-pill text-xs"
            >
              <MxIcon name="globe" className="h-3.5 w-3.5 text-mx-accent" />
              <span>备用网址</span>
            </button>

            {showUser ? (
              <Link href="/user" onClick={closeDrawer} className="mx-pill text-xs">
                <MxIcon name="user" className="h-3.5 w-3.5 text-mx-accent" />
                <span>会员中心</span>
              </Link>
            ) : null}
          </div>
        </div>
      </dialog>

      <DomainModal
        open={domainOpen}
        onClose={() => setDomainOpen(false)}
        siteUrl={site.site_url}
        mobileUrl={mobileUrl}
        extraDomains={extraDomains}
      />
    </>
  );
}
