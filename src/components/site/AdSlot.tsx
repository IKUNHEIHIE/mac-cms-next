/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { getExtra, type AdsConfig } from "@/lib/extraSettings";
import { safeHref } from "@/lib/maccms";

export type AdSlotProps = {
  slot: keyof AdsConfig;
  className?: string;
};

/**
 * Renders an enabled site advertisement slot as a clean sky-blue/dark bordered
 * banner card with sanitized hrefs and `no-referrer` image loading.
 */
export default async function AdSlot({ slot, className }: AdSlotProps) {
  const extra = await getExtra();
  const ad = extra.ads[slot];
  if (!ad?.enabled) return null;

  const link = safeHref(ad.link, "");
  const pic = safeHref(ad.pic, "");

  const content = pic ? (
    <div className="mx-card overflow-hidden">
      <img
        src={pic}
        alt={ad.title || "推广广告"}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        className="block h-24 sm:h-28 w-full object-cover"
      />
    </div>
  ) : (
    <div className="mx-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5">
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        <span className="inline-flex shrink-0 items-center rounded-md border border-mx-border bg-mx-soft px-2 py-0.5 text-[11px] font-semibold text-mx-accent">
          推广
        </span>
        <strong className="text-sm sm:text-base font-semibold text-mx-text truncate">
          {ad.title || "推荐内容"}
        </strong>
        {ad.sub ? <span className="text-xs sm:text-sm text-mx-muted">{ad.sub}</span> : null}
      </div>
      {ad.text ? <span className="text-xs sm:text-sm text-mx-muted">{ad.text}</span> : null}
    </div>
  );

  const wrapperClass = ["my-4", className].filter(Boolean).join(" ");

  if (!link) {
    return <div className={wrapperClass}>{content}</div>;
  }

  const isExternal = /^https?:\/\//i.test(link);
  return (
    <div className={wrapperClass}>
      {isExternal ? (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="block rounded-2xl transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          {content}
        </a>
      ) : (
        <Link
          href={link}
          className="block rounded-2xl transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          {content}
        </Link>
      )}
    </div>
  );
}
