"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getDeckCardState } from "@/lib/bannerDeck";
import { safeHref } from "@/lib/maccms";
import MxIcon from "./MxIcon";
import PosterImage from "./PosterImage";

export type BannerItem = {
  id: number;
  name: string;
  pic: string;
  sub: string;
  link: string;
  tag: string;
};

function subscribeReducedMotion(onChange: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function readReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Stacked 5-poster vertical coverflow hero carousel: center poster is largest and sharp,
 * flanked symmetrically by progressively smaller angled cards with sky/dark ambient haze.
 */
export default function Banner({ items }: { items: BannerItem[] }) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false,
  );

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const total = items.length;
  const activeIndex = selectedIndex < total ? selectedIndex : 0;
  const shouldAutoplay =
    !reducedMotion && !userPaused && !pointerInside && !focusInside && total > 1;

  useEffect(() => {
    if (!shouldAutoplay) return;
    const timer = window.setInterval(() => {
      setSelectedIndex((prev) => ((prev < total ? prev : 0) + 1) % total);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [shouldAutoplay, total]);

  if (!total) return null;

  const activeItem = items[activeIndex];
  const activeHref = safeHref(activeItem.link, "/");
  const isPlayAction = activeHref.includes("/vod/play/");

  function jumpTo(index: number, announce = true) {
    if (total <= 0) return;
    const normalized = ((index % total) + total) % total;
    setSelectedIndex(normalized);
    if (announce) {
      setAnnouncement(
        `第 ${normalized + 1} 张，共 ${total} 张：${items[normalized]?.name ?? ""}`,
      );
    }
  }

  function step(dir: -1 | 1) {
    if (total <= 1) return;
    const nextIdx = (activeIndex + dir + total) % total;
    jumpTo(nextIdx, true);
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="精选推荐轮播"
      onMouseEnter={() => setPointerInside(true)}
      onMouseLeave={() => setPointerInside(false)}
      onFocus={() => setFocusInside(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocusInside(false);
        }
      }}
      onKeyDown={(e) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          step(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          step(1);
        }
      }}
      className="relative w-full overflow-hidden border-b border-mx-border/60 bg-mx-hero-fade"
    >
      {/* Decorative blurred backdrop derived from active poster */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <PosterImage
          src={activeItem.pic}
          alt=""
          priority="low"
          className="h-full w-full scale-125 object-cover object-center opacity-20 blur-3xl dark:opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-mx-hero-fade/75 via-mx-soft/65 to-mx-hero-fade dark:from-mx-hero-fade/80 dark:via-[#16161a]/70 dark:to-mx-hero-fade" />
      </div>

      <div className="relative z-10 mx-container pt-4 pb-5 sm:pt-6 sm:pb-6">
        {/* 5-poster stacked vertical coverflow stage */}
        <div
          role="group"
          aria-label="精选海报叠层舞台"
          onPointerDown={(e) => {
            swipeStartRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerCancel={() => {
            swipeStartRef.current = null;
          }}
          onPointerUp={(e) => {
            const start = swipeStartRef.current;
            swipeStartRef.current = null;
            if (!start || total <= 1) return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
              step(dx < 0 ? 1 : -1);
            }
          }}
          className="mx-deck-stage relative mx-auto h-[296px] w-full max-w-[1160px] touch-pan-y overscroll-x-contain select-none sm:h-[344px] md:h-[360px] lg:h-[396px]"
        >
          {total > 1 ? (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="上一张海报"
                className="touch-manipulation absolute left-2 top-1/2 z-40 hidden min-h-10 min-w-10 -translate-y-1/2 items-center justify-center rounded-full border border-mx-border bg-mx-surface/90 text-mx-text shadow-md backdrop-blur-md transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent sm:inline-flex"
              >
                <MxIcon name="chevronLeft" className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="下一张海报"
                className="touch-manipulation absolute right-2 top-1/2 z-40 hidden min-h-10 min-w-10 -translate-y-1/2 items-center justify-center rounded-full border border-mx-border bg-mx-surface/90 text-mx-text shadow-md backdrop-blur-md transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent sm:inline-flex"
              >
                <MxIcon name="chevronRight" className="h-5 w-5" />
              </button>
            </>
          ) : null}

          {items.map((it, index) => {
            const { offset, visible, slot, zIndex } = getDeckCardState(index, activeIndex, total);
            const slotAttr = visible && slot !== null ? String(slot) : offset < 0 ? "hidden-left" : "hidden-right";
            const isCenter = slot === 0;
            const href = safeHref(it.link, "/");
            const absSlot = Math.abs(offset);

            return (
              <div
                key={it.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`第 ${index + 1} 张，共 ${total} 张`}
                aria-hidden={!visible ? "true" : undefined}
                data-slot={slotAttr}
                style={{ zIndex }}
                className="mx-deck-card aspect-[2/3] w-[168px] sm:w-[204px] md:w-[214px] lg:w-[238px]"
              >
                {isCenter ? (
                  <Link
                    href={href}
                    className="group relative block h-full w-full overflow-hidden rounded-2xl bg-mx-surface ring-2 ring-mx-accent/70 shadow-[0_20px_44px_-12px_rgba(37,99,235,0.28)] transition-shadow hover:ring-mx-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-mx-accent dark:shadow-[0_24px_50px_-12px_rgba(0,0,0,0.72)]"
                  >
                    <PosterImage
                      src={it.pic}
                      alt={it.name}
                      eager
                      priority="high"
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    {it.tag ? (
                      <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-mx-accent/90 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs backdrop-blur-xs">
                        {it.tag}
                      </span>
                    ) : null}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/20 opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-mx-accent/90 text-white shadow-lg">
                        <MxIcon name="play" className="h-5 w-5" />
                      </span>
                    </span>
                  </Link>
                ) : visible ? (
                  <button
                    type="button"
                    onClick={() => jumpTo(index, true)}
                    aria-label={`切换到：${it.name}`}
                    className={[
                      "group relative block h-full w-full overflow-hidden rounded-2xl border border-mx-border/90 bg-mx-surface shadow-[0_14px_30px_-12px_rgba(15,23,42,0.22)] transition-[filter,border-color] hover:border-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent dark:shadow-[0_18px_36px_-12px_rgba(0,0,0,0.6)]",
                      absSlot === 1
                        ? "brightness-[0.94] hover:brightness-100"
                        : "brightness-[0.86] hover:brightness-95",
                    ].join(" ")}
                  >
                    <PosterImage
                      src={it.pic}
                      alt={it.name}
                      eager
                      className="h-full w-full object-cover object-center"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent px-2.5 pb-2 pt-6 text-left opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <span className="block truncate text-xs font-medium text-white">
                        {it.name}
                      </span>
                    </span>
                  </button>
                ) : (
                  <div className="h-full w-full overflow-hidden rounded-2xl border border-mx-border/60 bg-mx-surface">
                    <PosterImage
                      src={it.pic}
                      alt=""
                      priority="low"
                      className="h-full w-full object-cover object-center"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Centered spotlight caption & CTA */}
        <div className="mx-auto mt-3 flex max-w-2xl flex-col items-center space-y-2 text-center sm:mt-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {activeItem.tag ? (
              <span className="inline-flex items-center rounded-full bg-mx-accent px-2.5 py-0.5 text-xs font-semibold text-white">
                {activeItem.tag}
              </span>
            ) : null}
            <span className="inline-flex items-center rounded-full border border-mx-border bg-mx-surface/85 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-mx-muted">
              {String(activeIndex + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
            </span>
          </div>

          <h2 className="text-lg font-bold tracking-tight text-mx-text line-clamp-1 sm:text-2xl">
            {activeItem.name}
          </h2>

          {activeItem.sub ? (
            <p className="max-w-xl text-xs text-mx-muted line-clamp-1 sm:text-sm">
              {activeItem.sub}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href={activeHref}
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-mx-accent px-5 py-2 text-sm font-semibold text-white shadow-md transition-colors hover:bg-mx-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              <MxIcon name={isPlayAction ? "play" : "info"} className="h-4 w-4" />
              <span>{isPlayAction ? "立即播放" : "查看详情"}</span>
            </Link>
          </div>

          {total > 1 ? (
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="上一张海报"
                className="touch-manipulation inline-flex min-h-8 min-w-8 items-center justify-center rounded-full border border-mx-border bg-mx-surface text-mx-text transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-mx-accent sm:hidden"
              >
                <MxIcon name="chevronLeft" className="h-4 w-4" />
              </button>

              <nav aria-label="切换海报" className="flex items-center gap-1">
                {items.map((it, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => jumpTo(idx, true)}
                      aria-label={`切换到第 ${idx + 1} 张：${it.name}`}
                      aria-current={isActive ? "true" : undefined}
                      className="touch-manipulation inline-flex min-h-7 min-w-7 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-mx-accent"
                    >
                      <span
                        className={[
                          "block h-1.5 rounded-full transition-all",
                          isActive ? "w-6 bg-mx-accent" : "w-2 bg-mx-muted/35 hover:bg-mx-muted/60",
                        ].join(" ")}
                      />
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={() => step(1)}
                aria-label="下一张海报"
                className="touch-manipulation inline-flex min-h-8 min-w-8 items-center justify-center rounded-full border border-mx-border bg-mx-surface text-mx-text transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-mx-accent sm:hidden"
              >
                <MxIcon name="chevronRight" className="h-4 w-4" />
              </button>

              {!reducedMotion ? (
                <button
                  type="button"
                  onClick={() => setUserPaused((p) => !p)}
                  aria-label={userPaused ? "继续轮播" : "暂停轮播"}
                  className="ml-1 inline-flex min-h-7 items-center justify-center rounded-full border border-mx-border bg-mx-surface px-2.5 text-[11px] font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-mx-accent"
                >
                  {userPaused ? "播放" : "暂停"}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}
