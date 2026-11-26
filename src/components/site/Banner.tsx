"use client";

import Autoplay from "embla-carousel-autoplay";
import useEmblaCarousel from "embla-carousel-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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
 * Full-bleed MXone hero poster carousel powered by Embla Carousel.
 * Features sky/dark edge fades (`--mx-hero-fade`), bottom-left readability scrim,
 * desktop interactive slide-title list, mobile dot controls, pause toggle,
 * and `prefers-reduced-motion` compliance.
 */
export default function Banner({ items }: { items: BannerItem[] }) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false,
  );

  const [autoplayPlugin] = useState(() =>
    Autoplay({
      delay: 5000,
      playOnInit: false,
      stopOnInteraction: true,
      stopOnMouseEnter: false,
      stopOnFocusIn: false,
    }),
  );

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: items.length > 1,
      duration: reducedMotion ? 0 : 25,
    },
    [autoplayPlugin],
  );

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const activeIndex = selectedIndex < items.length ? selectedIndex : 0;
  const shouldAutoplay =
    !reducedMotion && !userPaused && !pointerInside && !focusInside && items.length > 1;
  const shouldAutoplayRef = useRef(shouldAutoplay);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => {
      setSelectedIndex(emblaApi.selectedScrollSnap());
    };
    const onAutoplayPlay = () => {
      if (!shouldAutoplayRef.current) {
        emblaApi.plugins()?.autoplay?.stop();
      }
    };
    const resumeIfAllowed = () => {
      if (shouldAutoplayRef.current) {
        emblaApi.plugins()?.autoplay?.play();
      }
    };
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    emblaApi.on("autoplay:play", onAutoplayPlay);
    emblaApi.on("pointerUp", resumeIfAllowed);
    emblaApi.on("settle", resumeIfAllowed);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
      emblaApi.off("autoplay:play", onAutoplayPlay);
      emblaApi.off("pointerUp", resumeIfAllowed);
      emblaApi.off("settle", resumeIfAllowed);
    };
  }, [emblaApi]);

  useEffect(() => {
    shouldAutoplayRef.current = shouldAutoplay;
    const autoplay = emblaApi?.plugins()?.autoplay;
    if (!autoplay) return;
    if (shouldAutoplay) {
      autoplay.play();
    } else {
      autoplay.stop();
    }
  }, [emblaApi, shouldAutoplay]);

  if (!items.length) return null;

  function jumpTo(index: number, announce = true) {
    if (!emblaApi) return;
    emblaApi.scrollTo(index, reducedMotion);
    setSelectedIndex(index);
    if (announce) {
      setAnnouncement(`第 ${index + 1} 张，共 ${items.length} 张：${items[index]?.name ?? ""}`);
    }
  }

  function step(dir: -1 | 1) {
    if (!emblaApi || items.length <= 1) return;
    if (dir < 0) emblaApi.scrollPrev(reducedMotion);
    else emblaApi.scrollNext(reducedMotion);
    const nextIdx = (activeIndex + dir + items.length) % items.length;
    setAnnouncement(`第 ${nextIdx + 1} 张，共 ${items.length} 张：${items[nextIdx]?.name ?? ""}`);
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
      className="relative w-full overflow-hidden bg-[var(--mx-hero-fade)]"
    >
      <div className="relative mx-auto max-w-[1600px]">
        <div
          ref={emblaRef}
          className="overflow-hidden touch-pan-y overscroll-x-contain"
        >
          <div className="flex">
            {items.map((it, index) => {
              const href = safeHref(it.link, "/");
              const isPlayAction = href.includes("/vod/play/");

              return (
                <div
                  key={it.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`第 ${index + 1} 张，共 ${items.length} 张`}
                  className="relative min-w-0 flex-[0_0_100%] h-[290px] sm:h-[380px] lg:h-[460px]"
                >
                  <PosterImage
                    src={it.pic}
                    alt={it.name}
                    className="h-full w-full object-cover object-center"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[var(--mx-hero-fade)]/75 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden lg:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[var(--mx-hero-fade)] to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden lg:block absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[var(--mx-hero-fade)] to-transparent"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-slate-950/90 via-slate-950/45 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-8 sm:h-10 bg-gradient-to-t from-[var(--mx-hero-fade)] to-transparent"
                  />

                  <div className="relative z-10 mx-container flex h-full items-end pb-9 sm:pb-12 lg:pb-14">
                    <div className="max-w-xl lg:max-w-2xl lg:pr-80 space-y-2.5 text-white">
                      <div className="flex flex-wrap items-center gap-2">
                        {it.tag ? (
                          <span className="inline-flex items-center rounded-full bg-mx-accent/90 px-2.5 py-0.5 text-xs font-semibold text-white shadow-xs">
                            {it.tag}
                          </span>
                        ) : null}
                        <span className="inline-flex items-center rounded-full border border-white/20 bg-slate-950/50 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-white/90 backdrop-blur-xs">
                          {String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
                        </span>
                      </div>

                      <h2 className="text-xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white drop-shadow-sm line-clamp-2 text-balance">
                        {it.name}
                      </h2>

                      {it.sub ? (
                        <p className="text-xs sm:text-sm leading-relaxed text-white/85 line-clamp-2 drop-shadow-xs">
                          {it.sub}
                        </p>
                      ) : null}

                      <div className="pt-1">
                        <Link
                          href={href}
                          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-mx-accent px-5 py-2 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-mx-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                          <MxIcon name={isPlayAction ? "play" : "info"} className="h-4 w-4" />
                          <span>{isPlayAction ? "立即播放" : "查看详情"}</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {items.length > 1 ? (
          <div className="pointer-events-none absolute inset-0 z-20 mx-container hidden lg:flex items-center justify-end">
            <div className="pointer-events-auto w-72 xl:w-80 rounded-2xl border border-white/15 bg-slate-950/72 p-3 text-white shadow-2xl backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-white/90">
                  <MxIcon name="fire" className="h-3.5 w-3.5 text-mx-accent" />
                  <span>正在热播</span>
                </span>
                <div className="flex items-center gap-1">
                  {!reducedMotion ? (
                    <button
                      type="button"
                      onClick={() => setUserPaused((p) => !p)}
                      aria-label={userPaused ? "继续轮播" : "暂停轮播"}
                      title={userPaused ? "继续轮播" : "暂停轮播"}
                      className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 px-2 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
                    >
                      {userPaused ? "播放" : "暂停"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="上一张幻灯片"
                    className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <MxIcon name="chevronLeft" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="下一张幻灯片"
                    className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <MxIcon name="chevronRight" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <ul className="space-y-1">
                {items.map((it, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <li key={it.id}>
                      <button
                        type="button"
                        onMouseEnter={() => jumpTo(idx, false)}
                        onClick={() => jumpTo(idx, true)}
                        aria-current={isActive ? "true" : undefined}
                        className={[
                          "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-white",
                          isActive
                            ? "border-l-2 border-white bg-mx-accent/90 font-semibold text-white shadow-xs"
                            : "border-l-2 border-transparent text-white/80 hover:bg-white/10 hover:text-white",
                        ].join(" ")}
                      >
                        <span className="shrink-0 font-mono text-[11px] opacity-80 tabular-nums">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{it.name}</span>
                        {isActive && it.tag ? (
                          <span className="shrink-0 rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            {it.tag}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        ) : null}
      </div>

      {items.length > 1 ? (
        <div className="mx-container flex items-center justify-center gap-1 py-2 lg:hidden">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="上一张幻灯片"
            className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-full border border-mx-border bg-mx-surface text-mx-text transition-colors hover:border-mx-accent hover:text-mx-accent"
          >
            <MxIcon name="chevronLeft" className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center">
            {items.map((it, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => jumpTo(idx, true)}
                  aria-label={`切换到第 ${idx + 1} 张：${it.name}`}
                  aria-current={isActive ? "true" : undefined}
                  className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-mx-accent"
                >
                  <span
                    className={[
                      "block h-1.5 rounded-full transition-all",
                      isActive ? "w-5 bg-mx-accent" : "w-1.5 bg-mx-muted/40",
                    ].join(" ")}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => step(1)}
            aria-label="下一张幻灯片"
            className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-full border border-mx-border bg-mx-surface text-mx-text transition-colors hover:border-mx-accent hover:text-mx-accent"
          >
            <MxIcon name="chevronRight" className="h-3.5 w-3.5" />
          </button>

          {!reducedMotion ? (
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-label={userPaused ? "继续轮播" : "暂停轮播"}
              className="ml-1 inline-flex min-h-7 items-center justify-center rounded-full border border-mx-border bg-mx-surface px-2.5 text-[11px] font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent"
            >
              {userPaused ? "播放" : "暂停"}
            </button>
          ) : null}
        </div>
      ) : null}

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}
