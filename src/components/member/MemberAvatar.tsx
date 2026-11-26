"use client";
/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import { sanitizePortraitUrl } from "@/lib/memberCenter";

/**
 * Circular member avatar with sanitized portrait URL, no-referrer loading,
 * and automatic initial monogram fallback when absent or failed.
 */
export default function MemberAvatar({
  src,
  name,
  className = "h-12 w-12 text-base",
}: {
  src?: string | null;
  name: string;
  className?: string;
}) {
  const safeSrc = sanitizePortraitUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(safeSrc) && failedSrc !== safeSrc;
  const initial = (name.trim().slice(0, 1) || "会").toUpperCase();

  if (showImage) {
    return (
      <span
        className={[
          "relative inline-flex shrink-0 overflow-hidden rounded-full border border-mx-border bg-mx-soft",
          className,
        ].join(" ")}
      >
        <img
          src={safeSrc}
          alt={`${name} 头像`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(safeSrc)}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={[
        "inline-flex shrink-0 items-center justify-center rounded-full border border-mx-accent/25 bg-mx-accent/12 font-bold text-mx-accent",
        className,
      ].join(" ")}
    >
      {initial}
    </span>
  );
}
