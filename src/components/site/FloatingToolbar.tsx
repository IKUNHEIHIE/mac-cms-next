"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { HTMLAttributes } from "react";
import type { ThemeMode } from "@/lib/settings";
import { convertDomSubtree } from "@/lib/zhConvert";
import MxIcon from "./MxIcon";

const FOCUSGROUP_TOOLBAR_ATTR = {
  focusgroup: "toolbar wrap block",
} as HTMLAttributes<HTMLDivElement>;

function subscribeTheme(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-mx-theme"],
  });
  window.addEventListener("storage", onStoreChange);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStoreChange);
  };
}

function readThemeSnapshot(fallback: ThemeMode): ThemeMode {
  if (typeof document === "undefined") return fallback;
  const attr = document.documentElement.dataset.mxTheme;
  return attr === "dark" || attr === "sky" ? attr : fallback;
}

function subscribeLang(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const onCustom = () => onStoreChange();
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("mxone-lang-change", onCustom);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("mxone-lang-change", onCustom);
  };
}

function readLangSnapshot(): "s" | "t" {
  if (typeof window === "undefined") return "s";
  try {
    return localStorage.getItem("mxone_lang") === "t" ? "t" : "s";
  } catch {
    return "s";
  }
}

function subscribeScrollTop(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  let prev = window.scrollY > 300;
  const check = () => {
    const next = window.scrollY > 300;
    if (next !== prev) {
      prev = next;
      onStoreChange();
    }
  };
  window.addEventListener("scroll", check, { passive: true });
  return () => window.removeEventListener("scroll", check);
}

function readScrollTopSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.scrollY > 300;
}

export type FloatingToolbarProps = {
  defaultMode: ThemeMode;
  hasMobileNav?: boolean;
};

function SearchParamsZhSync({
  lang,
  pathname,
}: {
  lang: "s" | "t";
  pathname: string;
}) {
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    if (lang === "t") {
      convertDomSubtree(document.body, "t");
    }
  }, [lang, pathname, search]);

  return null;
}

/**
 * Fixed bottom-right floating action stack providing theme switch,
 * Simplified/Traditional Chinese toggle, `/gbook` & `/topic` shortcuts,
 * scroll-to-top button, and compact collapse toggle on mobile screens.
 */
export default function FloatingToolbar({
  defaultMode,
  hasMobileNav = true,
}: FloatingToolbarProps) {
  const pathname = usePathname();
  const stackId = useId();
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const theme = useSyncExternalStore(
    subscribeTheme,
    () => readThemeSnapshot(defaultMode),
    () => defaultMode,
  );
  const lang = useSyncExternalStore<"s" | "t">(subscribeLang, readLangSnapshot, () => "s");
  const showBackTop = useSyncExternalStore(
    subscribeScrollTop,
    readScrollTopSnapshot,
    () => false,
  );

  // Roving-tabindex fallback for browsers lacking native focusgroup support
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar) return;
    if ("focusGroup" in HTMLElement.prototype) return;

    const getVisibleItems = () =>
      Array.from(bar.querySelectorAll<HTMLElement>("a, button")).filter(
        (el) => el.getClientRects().length > 0,
      );

    const syncInitialTabIndex = () => {
      const items = getVisibleItems();
      if (!items.length) return;
      const active =
        document.activeElement instanceof HTMLElement && items.includes(document.activeElement)
          ? document.activeElement
          : null;
      const current = active ?? items.find((el) => el.tabIndex === 0) ?? items[0];
      items.forEach((el) => {
        el.tabIndex = el === current ? 0 : -1;
      });
    };
    syncInitialTabIndex();

    const mq = window.matchMedia("(min-width: 768px)");
    mq.addEventListener("change", syncInitialTabIndex);

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const items = getVisibleItems();
      if (!items.includes(target)) return;
      items.forEach((el) => {
        el.tabIndex = el === target ? 0 : -1;
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const items = getVisibleItems();
      if (!items.length) return;
      const activeIdx = items.indexOf(document.activeElement as HTMLElement);
      if (activeIdx === -1) return;

      let nextIdx = -1;
      if (e.key === "ArrowDown") {
        nextIdx = (activeIdx + 1) % items.length;
      } else if (e.key === "ArrowUp") {
        nextIdx = (activeIdx - 1 + items.length) % items.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = items.length - 1;
      }

      if (nextIdx >= 0) {
        e.preventDefault();
        items.forEach((el, idx) => {
          el.tabIndex = idx === nextIdx ? 0 : -1;
        });
        items[nextIdx]?.focus();
      }
    };

    bar.addEventListener("focusin", onFocusIn);
    bar.addEventListener("keydown", onKeyDown);
    return () => {
      mq.removeEventListener("change", syncInitialTabIndex);
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("keydown", onKeyDown);
    };
  }, [showBackTop, mobileExpanded]);

  function toggleTheme() {
    const next: ThemeMode = theme === "dark" ? "sky" : "dark";
    try {
      localStorage.setItem("mxone_theme", next);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.dataset.mxTheme = next;
    document
      .querySelector('meta[name="color-scheme"]')
      ?.setAttribute("content", next === "dark" ? "dark" : "light");
  }

  function toggleLang() {
    const next = lang === "t" ? "s" : "t";
    try {
      localStorage.setItem("mxone_lang", next);
    } catch {
      // Ignore storage errors
    }
    if (next === "s") {
      convertDomSubtree(document.body, "s");
    }
    window.dispatchEvent(new Event("mxone-lang-change"));
  }

  function scrollToTop() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }

  const itemClass =
    "inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-mx-border bg-mx-surface/95 text-mx-text shadow-md backdrop-blur-md transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent";

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-orientation="vertical"
      aria-label="快捷工具栏"
      {...FOCUSGROUP_TOOLBAR_ATTR}
      className={[
        "fixed right-3 md:right-5 z-30 flex flex-col items-end gap-2",
        hasMobileNav
          ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-6"
          : "bottom-5 md:bottom-6",
      ].join(" ")}
    >
      <Suspense fallback={null}>
        <SearchParamsZhSync lang={lang} pathname={pathname} />
      </Suspense>
      <div
        id={stackId}
        className={[
          "flex-col items-center gap-2",
          mobileExpanded ? "flex" : "hidden md:flex",
        ].join(" ")}
      >
        <button
          type="button"
          onClick={toggleTheme}
          aria-pressed={theme === "dark"}
          aria-label="切换日间或暗黑主题"
          title={theme === "dark" ? "切换浅色天蓝主题" : "切换暗黑主题"}
          className={[
            itemClass,
            "aria-[pressed=true]:border-mx-accent aria-[pressed=true]:bg-mx-soft aria-[pressed=true]:text-mx-accent",
          ].join(" ")}
        >
          <span className="dark:hidden">
            <MxIcon name="moon" className="h-4.5 w-4.5" />
          </span>
          <span className="hidden dark:inline-block">
            <MxIcon name="sun" className="h-4.5 w-4.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={toggleLang}
          aria-pressed={lang === "t"}
          aria-label="简繁体中文切换"
          title={lang === "t" ? "切换为简体中文" : "切换为繁体中文"}
          className={[
            itemClass,
            "text-xs font-bold aria-[pressed=true]:border-mx-accent aria-[pressed=true]:bg-mx-soft aria-[pressed=true]:text-mx-accent",
          ].join(" ")}
        >
          <span>{lang === "t" ? "简" : "繁"}</span>
        </button>

        <Link href="/gbook" aria-label="留言反馈" title="留言反馈" className={itemClass}>
          <MxIcon name="comment" className="h-4.5 w-4.5" />
        </Link>

        <Link href="/topic" aria-label="影视专题" title="影视专题" className={itemClass}>
          <MxIcon name="topic" className="h-4.5 w-4.5" />
        </Link>

        {showBackTop ? (
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="返回顶部"
            title="返回顶部"
            className={itemClass}
          >
            <MxIcon name="up" className="h-4.5 w-4.5" />
          </button>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => setMobileExpanded((prev) => !prev)}
        aria-expanded={mobileExpanded}
        aria-controls={stackId}
        aria-label={mobileExpanded ? "收起快捷工具" : "展开快捷工具"}
        className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-mx-border bg-mx-accent text-white shadow-lg transition-colors hover:bg-mx-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent md:hidden"
      >
        <MxIcon name={mobileExpanded ? "close" : "menu"} className="h-4.5 w-4.5" />
      </button>
    </div>
  );
}
