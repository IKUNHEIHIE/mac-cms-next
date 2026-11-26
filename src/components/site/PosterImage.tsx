/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { poster } from "@/lib/maccms";

const FALLBACK_SRC = "/theme/mxone/nopic.svg";

/**
 * Anti-hotlink poster image wrapper with lazy loading and loop-safe SVG fallback.
 */
export default function PosterImage({
  src,
  alt,
  className,
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const initialSrc = poster(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedSrc = failedSrc === initialSrc ? FALLBACK_SRC : initialSrc;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        if (resolvedSrc !== FALLBACK_SRC) {
          setFailedSrc(initialSrc);
        }
      }}
    />
  );
}
