import Link from "next/link";
import type { VodLike } from "@/lib/maccms";
import { safeHref, vodLink, vodSubline } from "@/lib/maccms";
import MxIcon from "./MxIcon";
import PosterImage from "./PosterImage";

export type VodCardData = VodLike & {
  vodActor?: string | null;
  vodSub?: string | null;
  vodHits?: number | null;
  vodClass?: string | null;
  vodPicThumb?: string | null;
  vodBlurb?: string | null;
  vodLevel?: number | null;
};

/**
 * MXone 2:3 vertical poster card with top-right score/remarks badge,
 * bottom metadata strip, desktop hover quick-preview overlay, and title/subtitle.
 */
export default function VodCard({
  vod,
  playlink = 0,
  showDate = false,
  num,
  className,
}: {
  vod: VodCardData;
  playlink?: number;
  showDate?: boolean;
  num?: number;
  className?: string;
}) {
  const href = safeHref(vodLink(vod, playlink), `/vod/detail/${vod.vodId}`);
  const hasScore = typeof vod.vodScore === "number" && vod.vodScore > 0;
  const subline = vodSubline(vod);
  const topBadge = hasScore
    ? `${vod.vodScore!.toFixed(1)}分`
    : vod.vodLevel && vod.vodLevel >= 9
      ? "推荐"
      : subline;
  const sub = vod.vodSub || vod.vodActor || subline;
  const previewText = vod.vodBlurb?.trim() || vod.vodActor?.trim() || vod.vodClass?.trim() || subline;
  const classTag = vod.vodClass?.split(/[,，/\s]+/).find(Boolean)?.slice(0, 4);

  return (
    <li
      data-num={num}
      className={["relative list-none min-w-0", className].filter(Boolean).join(" ")}
    >
      <Link
        href={href}
        title={vod.vodName}
        className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
      >
        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-mx-border bg-mx-soft shadow-xs transition-[border-color,box-shadow] duration-200 group-hover:border-mx-accent/60 group-hover:shadow-md">
          <PosterImage
            src={vod.vodPicThumb || vod.vodPic}
            alt={vod.vodName}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
          />

          <span
            className={[
              "absolute top-2 right-2 z-10 inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold leading-tight backdrop-blur-xs",
              hasScore
                ? "bg-amber-500/95 text-white shadow-xs"
                : "bg-slate-900/75 text-white",
            ].join(" ")}
          >
            {topBadge}
          </span>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent"
          />

          {!showDate && (vod.vodYear || classTag || (hasScore && vod.vodRemarks)) ? (
            <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 flex items-center justify-between gap-1.5 text-[11px] text-white/95">
              <div className="flex min-w-0 items-center gap-1">
                {vod.vodYear ? (
                  <span className="rounded bg-white/15 px-1.5 py-0.5 backdrop-blur-xs">
                    {vod.vodYear}
                  </span>
                ) : null}
                {classTag ? (
                  <span className="truncate rounded bg-white/15 px-1.5 py-0.5 backdrop-blur-xs">
                    {classTag}
                  </span>
                ) : null}
              </div>
              {hasScore && vod.vodRemarks ? (
                <span className="max-w-[55%] truncate font-medium text-white/90">
                  {vod.vodRemarks}
                </span>
              ) : null}
            </div>
          ) : null}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 hidden md:flex flex-col justify-between bg-gradient-to-t from-slate-950/92 via-slate-950/65 to-slate-950/30 p-3 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
          >
            <div className="flex items-center justify-between gap-1.5 text-[11px] text-white/85">
              <span className="truncate rounded bg-white/15 px-1.5 py-0.5">
                {vod.vodRemarks || subline}
              </span>
              {vod.vodYear ? <span>{vod.vodYear}</span> : null}
            </div>

            <div className="flex items-center justify-center">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-mx-accent text-white shadow-lg ring-4 ring-white/20">
                <MxIcon name="play" className="h-5 w-5 translate-x-0.5" />
              </span>
            </div>

            <div className="space-y-1">
              <p className="line-clamp-1 text-xs font-semibold text-white">{vod.vodName}</p>
              <p className="line-clamp-2 text-[11px] leading-snug text-white/80">{previewText}</p>
            </div>
          </div>
        </div>

        <p className="mt-2 truncate text-sm font-semibold text-mx-text transition-colors group-hover:text-mx-accent">
          {vod.vodName}
        </p>
        <p className="mt-0.5 truncate text-xs text-mx-muted">{sub}</p>
      </Link>
    </li>
  );
}
