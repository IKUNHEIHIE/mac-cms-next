"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { safeHref } from "@/lib/maccms";
import MxIcon from "./MxIcon";
import VodCard, { type VodCardData } from "./VodCard";

export type NewVodTab = {
  id: number;
  label: string;
  href: string;
  vods: VodCardData[];
};

export type NewVodTabsProps = {
  tabs: NewVodTab[];
  playlink?: number;
};

/**
 * Interactive multi-category "Latest Updates" tabbed showcase with single-row
 * keyboard-navigable tabs, `hidden="until-found"` panels for find-in-page,
 * and a dynamic "查看更多" link matching the active category.
 */
export default function NewVodTabs({ tabs, playlink = 0 }: NewVodTabsProps) {
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const [activeIdx, setActiveIdx] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);

  const safeActive = activeIdx < tabs.length ? activeIdx : 0;

  useEffect(() => {
    const cleanups: (() => void)[] = [];
    panelRefs.current.slice(0, tabs.length).forEach((panel, idx) => {
      if (!panel) return;
      if (idx !== safeActive) {
        panel.setAttribute("hidden", "until-found");
      } else {
        panel.removeAttribute("hidden");
      }
      const onBeforeMatch = () => {
        setActiveIdx(idx);
        tabRefs.current[idx]?.scrollIntoView({ block: "nearest", inline: "nearest" });
      };
      panel.addEventListener("beforematch", onBeforeMatch);
      cleanups.push(() => panel.removeEventListener("beforematch", onBeforeMatch));
    });
    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [safeActive, tabs.length]);

  if (!tabs.length) return null;

  const activeTab = tabs[safeActive];
  const moreHref = safeHref(activeTab.href, "/vod/show");

  function selectTab(idx: number, moveFocus = false) {
    setActiveIdx(idx);
    const btn = tabRefs.current[idx];
    if (!btn) return;
    if (moveFocus) btn.focus();
    btn.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIdx = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabs.length - 1;

    if (nextIdx >= 0) {
      e.preventDefault();
      selectTab(nextIdx, true);
    }
  }

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 id={headingId} className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
          <MxIcon name="clock" className="h-5 w-5 text-mx-accent" />
          <span>最新影片</span>
        </h2>

        <Link
          href={moreHref}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-mx-border bg-mx-surface px-3 py-1 text-xs sm:text-sm font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          <span>查看更多</span>
          <span className="sr-only">{activeTab.label}</span>
          <MxIcon name="chevronRight" className="h-4 w-4" />
        </Link>
      </div>

      <div
        role="tablist"
        aria-labelledby={headingId}
        className="mx-no-scrollbar mt-3 flex items-center gap-1 overflow-x-auto border-b border-mx-border"
      >
        {tabs.map((tab, i) => {
          const isSelected = i === safeActive;
          const tabId = `${baseId}-tab-${tab.id}`;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => selectTab(i)}
              onKeyDown={(e) => handleKeyDown(e, i)}
              className="relative inline-flex shrink-0 items-center justify-center rounded-t-xl border border-transparent px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-mx-muted transition-colors hover:text-mx-accent aria-[selected=true]:bg-mx-soft/75 aria-[selected=true]:text-mx-accent aria-[selected=true]:after:absolute aria-[selected=true]:after:inset-x-2 aria-[selected=true]:after:bottom-0 aria-[selected=true]:after:border-b-[3px] aria-[selected=true]:after:border-mx-accent aria-[selected=true]:after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div>
        {tabs.map((tab, i) => {
          const isSelected = i === safeActive;
          const tabId = `${baseId}-tab-${tab.id}`;
          return (
            <div
              key={tab.id}
              ref={(el) => {
                panelRefs.current[i] = el;
              }}
              role="tabpanel"
              aria-labelledby={tabId}
              tabIndex={isSelected && tab.vods.length === 0 ? 0 : undefined}
              hidden={!isSelected}
            >
              <div className="pt-4">
                {tab.vods.length > 0 ? (
                  <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
                    {tab.vods.map((v, idx) => (
                      <VodCard key={v.vodId} vod={v} playlink={playlink} num={idx + 1} />
                    ))}
                  </ul>
                ) : (
                  <div className="mx-card py-10 text-center text-sm text-mx-muted">
                    该分类暂无最新影片
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
