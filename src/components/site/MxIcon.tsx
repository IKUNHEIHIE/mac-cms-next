import type { ReactNode } from "react";

export type MxIconName =
  | "search"
  | "play"
  | "home"
  | "movie"
  | "tv"
  | "variety"
  | "anime"
  | "sports"
  | "news"
  | "topic"
  | "rank"
  | "user"
  | "globe"
  | "heart"
  | "heartFill"
  | "download"
  | "share"
  | "qrcode"
  | "flag"
  | "up"
  | "sun"
  | "moon"
  | "comment"
  | "menu"
  | "close"
  | "chevronRight"
  | "chevronLeft"
  | "sort"
  | "copy"
  | "check"
  | "back"
  | "filter"
  | "fire"
  | "clock"
  | "info";

const ICONS: Record<MxIconName, ReactNode> = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  play: (
    <path
      fill="currentColor"
      stroke="none"
      d="M8.25 5.65c0-.93 1.02-1.5 1.82-1.01l9.78 6.08a1.2 1.2 0 0 1 0 2.04l-9.78 6.08c-.8.5-1.82-.08-1.82-1.02V5.65Z"
    />
  ),
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </>
  ),
  movie: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M7 4v16M17 4v16M3 9.5h4M17 9.5h4M3 14.5h4M17 14.5h4M7 12h10" />
    </>
  ),
  tv: (
    <>
      <rect x="3" y="6.5" width="18" height="13" rx="2.5" />
      <path d="m8.5 3.5 3.5 3 3.5-3M8.5 22h7" />
    </>
  ),
  variety: (
    <>
      <path d="m12 3 1.9 4.5 4.8.5-3.6 3.2 1.1 4.8L12 13.4 7.8 16l1.1-4.8L5.3 8l4.8-.5L12 3Z" />
      <path d="M5 19.5h14" />
    </>
  ),
  anime: (
    <>
      <path d="m12 2.75 2.1 5.15 5.4.55-4.05 3.6 1.2 5.3L12 14.55l-4.65 2.8 1.2-5.3-4.05-3.6 5.4-.55L12 2.75Z" />
      <circle cx="19" cy="19" r="1.5" />
      <circle cx="5" cy="19" r="1.2" />
    </>
  ),
  sports: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 6H4.5A1.5 1.5 0 0 0 3 7.5V9a3 3 0 0 0 3 3h1.2M17 6h2.5A1.5 1.5 0 0 1 21 7.5V9a3 3 0 0 1-3 3h-1.2" />
      <path d="M12 14v6M8.5 20h7" />
    </>
  ),
  news: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 8.5h8M8 12.5h8M8 16.5h5" />
    </>
  ),
  topic: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  rank: (
    <>
      <path d="M4 20h16" />
      <rect x="5" y="12" width="3.5" height="8" rx="1" />
      <rect x="10.25" y="5" width="3.5" height="15" rx="1" />
      <rect x="15.5" y="9" width="3.5" height="11" rx="1" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.25" r="3.75" />
      <path d="M4.75 20a7.25 7.25 0 0 1 14.5 0" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 9.5h17M3.5 14.5h17" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
    </>
  ),
  heart: (
    <path d="M12 20.25s-7.5-4.6-9.1-9.35C1.8 7.6 4.1 4.5 7.4 4.5c2 0 3.6 1.05 4.6 2.6 1-1.55 2.6-2.6 4.6-2.6 3.3 0 5.6 3.1 4.5 6.4-1.6 4.75-9.1 9.35-9.1 9.35Z" />
  ),
  heartFill: (
    <path
      fill="currentColor"
      stroke="none"
      d="M12 21.15s-8.1-4.95-9.8-10.05C1 7.45 3.65 4 7.35 4c2.15 0 3.85 1.1 4.65 2.55C12.8 5.1 14.5 4 16.65 4 20.35 4 23 7.45 21.8 11.1 20.1 16.2 12 21.15 12 21.15Z"
    />
  ),
  download: (
    <>
      <path d="M12 4v11.5M7.5 11.5 12 16l4.5-4.5" />
      <path d="M4 17.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1.5" />
    </>
  ),
  share: (
    <>
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
    </>
  ),
  qrcode: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
      <path d="M13.5 13.5h3v3h-3zM17.5 17.5h3v3h-3zM19 13.5h1.5v2M13.5 19v1.5h2" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V4" />
      <path d="M5 5h12.5l-2 4 2 4H5" />
    </>
  ),
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20.2 14.5A8.5 8.5 0 0 1 9.5 3.8a8.5 8.5 0 1 0 10.7 10.7Z" />,
  comment: (
    <>
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H9l-5 3.5V6.5Z" />
      <path d="M8.5 9.5h7M8.5 13h4.5" />
    </>
  ),
  menu: <path d="M4 6.5h16M4 12h16M4 17.5h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  chevronLeft: <path d="m15 6-6 6 6 6" />,
  sort: (
    <>
      <path d="M8 5v14M4.5 8.5 8 5l3.5 3.5" />
      <path d="M16 19V5M12.5 15.5 16 19l3.5-3.5" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  filter: <path d="M4 5h16l-6 7.2v5.3l-4 2v-7.3L4 5Z" />,
  fire: (
    <path d="M12.4 2.8c.4 3.1-1.9 5.2-1.9 7.4 0 1.1.8 2 1.9 2 1.2 0 2-1.1 2-2.6 0-.7-.1-1.3-.3-1.9 2.7 1.6 4.4 4.2 4.4 7.1a6.5 6.5 0 1 1-13 0c0-3.4 2-6.2 4.7-8.8.8-.8 1.6-1.9 2.2-3.2Z" />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.5h.01" />
    </>
  ),
};

/**
 * Crisp inline SVG icon library for MXone UI elements.
 */
export default function MxIcon({ name, className }: { name: MxIconName; className?: string }) {
  const hasSize = /\b(w-|h-|size-)/.test(className ?? "");
  const classes = ["inline-block shrink-0", hasSize ? "" : "w-5 h-5", className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={classes}
    >
      {ICONS[name]}
    </svg>
  );
}
