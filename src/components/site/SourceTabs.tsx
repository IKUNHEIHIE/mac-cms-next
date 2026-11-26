"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import type { PlaySource } from "@/lib/maccms";
import MxIcon from "./MxIcon";

const COLLAPSE_THRESHOLD = 48;

/**
 * Interactive source-tab and episode selector with episode count badges,
 * ascending/descending sort toggle, latest-2 badge, and collapse/expand for long series.
 */
export default function SourceTabs({
  vodId,
  sources,
  sid,
  nid,
}: {
  vodId: number;
  sources: PlaySource[];
  sid?: number;
  nid?: number;
}) {
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const initialIdx = Math.max(
    0,
    sources.findIndex((s) => s.sid === sid),
  );
  const [active, setActive] = useState(initialIdx);
  const [desc, setDesc] = useState(false);

  const initialSource = sources[initialIdx];
  const initialEpIndex =
    initialSource && nid ? initialSource.urls.findIndex((u) => u.nid === nid) : -1;
  const [expanded, setExpanded] = useState(initialEpIndex >= COLLAPSE_THRESHOLD);

  if (!sources.length) {
    return (
      <div className="mx-card flex flex-col items-center justify-center gap-2 py-8 px-4 text-center text-sm text-mx-muted">
        <MxIcon name="info" className="h-6 w-6 text-mx-accent" />
        <p>暂无播放地址</p>
      </div>
    );
  }

  const safeActive = active < sources.length ? active : 0;
  const cur = sources[safeActive];
  const orderedUrls = desc ? [...cur.urls].reverse() : cur.urls;
  const latestNids = new Set(
    cur.urls.length > 2 ? cur.urls.slice(-2).map((u) => u.nid) : [],
  );
  const canCollapse = orderedUrls.length > COLLAPSE_THRESHOLD;
  const visibleUrls = canCollapse && !expanded
    ? orderedUrls.slice(0, COLLAPSE_THRESHOLD)
    : orderedUrls;

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (index + 1) % sources.length;
    else if (e.key === "ArrowLeft") nextIdx = (index - 1 + sources.length) % sources.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = sources.length - 1;

    if (nextIdx >= 0) {
      e.preventDefault();
      setActive(nextIdx);
      tabRefs.current[nextIdx]?.focus();
    }
  }

  const activePanelId = `${baseId}-panel-${cur.sid}`;
  const activeTabId = `${baseId}-tab-${cur.sid}`;

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label="播放线路"
        className="mx-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
      >
        {sources.map((s, i) => {
          const isSelected = i === safeActive;
          return (
            <button
              key={s.sid}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              id={`${baseId}-tab-${s.sid}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel-${s.sid}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActive(i)}
              onKeyDown={(e) => handleTabKeyDown(e, i)}
              className={[
                isSelected ? "mx-pill-active" : "mx-pill",
                "shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent",
              ].join(" ")}
            >
              <span>{s.show}</span>
              <span
                className={[
                  "rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums",
                  isSelected
                    ? "bg-white/20 text-white"
                    : "bg-mx-surface text-mx-muted",
                ].join(" ")}
              >
                {s.urls.length}
              </span>
            </button>
          );
        })}
      </div>

      <div
        id={activePanelId}
        role="tabpanel"
        aria-labelledby={activeTabId}
        className="mx-card p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-mx-border pb-2.5">
          <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-mx-muted">
            <MxIcon name="play" className="h-4 w-4 text-mx-accent" />
            <span>
              当前线路 <strong className="font-semibold text-mx-text">{cur.show}</strong> · 共{" "}
              <span className="tabular-nums">{cur.urls.length}</span> 集
            </span>
          </p>

          {cur.urls.length > 1 ? (
            <button
              type="button"
              onClick={() => setDesc((d) => !d)}
              aria-pressed={desc}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-mx-border bg-mx-soft px-3 text-xs font-medium text-mx-text transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              <MxIcon name="sort" className="h-3.5 w-3.5 text-mx-accent" />
              <span>{desc ? "倒序" : "正序"}</span>
            </button>
          ) : null}
        </div>

        <ul className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
          {visibleUrls.map((u) => {
            const isCurrent = sid === cur.sid && nid === u.nid;
            const isLatest = latestNids.has(u.nid);

            return (
              <li key={u.nid} className="min-w-0">
                <Link
                  href={`/vod/play/${vodId}/${cur.sid}/${u.nid}`}
                  aria-current={isCurrent ? "page" : undefined}
                  title={u.name}
                  className={[
                    "relative flex min-h-10 items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-xs sm:text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent",
                    isCurrent
                      ? "border-mx-accent bg-mx-accent font-semibold text-white shadow-xs"
                      : "border-mx-border bg-mx-soft/70 font-medium text-mx-text hover:border-mx-accent hover:bg-mx-soft hover:text-mx-accent",
                  ].join(" ")}
                >
                  <span className="truncate">{u.name}</span>
                  {isLatest ? (
                    <span
                      className={[
                        "shrink-0 rounded px-1 py-0.5 text-[10px] font-bold leading-none",
                        isCurrent
                          ? "bg-white/25 text-white"
                          : "bg-amber-500 text-white",
                      ].join(" ")}
                    >
                      最新
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>

        {canCollapse ? (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="mx-pill text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              <span>
                {expanded
                  ? "收起部分剧集"
                  : `展开全部剧集 (共 ${cur.urls.length} 集)`}
              </span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
