import Link from "next/link";
import { safeHref } from "@/lib/maccms";

const TOP_BADGE_CLASSES = [
  "bg-amber-600 text-white shadow-xs",
  "bg-slate-500 text-white shadow-xs",
  "bg-orange-700 text-white shadow-xs",
];

/**
 * 1–10 ranked video list with gold/silver/bronze highlight pills for Top 1–3
 * and soft sky-blue hover rows.
 */
export default function RankList({
  items,
  playlink = 0,
}: {
  items: { vodId: number; vodName: string; typeName: string; playHref: string; detailHref: string }[];
  playlink?: number;
}) {
  if (!items.length) {
    return <p className="py-6 text-center text-sm text-mx-muted">暂无榜单数据</p>;
  }

  return (
    <ol className="space-y-1">
      {items.map((v, i) => {
        const href = safeHref(playlink ? v.playHref : v.detailHref);
        const badgeClass =
          TOP_BADGE_CLASSES[i] ?? "border border-mx-border bg-mx-soft text-mx-muted";

        return (
          <li key={v.vodId}>
            <Link
              href={href}
              title={v.vodName}
              className="group flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition-colors hover:bg-mx-soft focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-mx-accent"
            >
              <span
                className={[
                  "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums",
                  badgeClass,
                ].join(" ")}
              >
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium text-mx-text transition-colors group-hover:text-mx-accent">
                {v.vodName}
              </span>
              {v.typeName ? (
                <span className="shrink-0 rounded-md bg-mx-soft/80 px-1.5 py-0.5 text-[11px] text-mx-muted transition-colors group-hover:bg-mx-surface group-hover:text-mx-accent">
                  {v.typeName}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
