"use client";

import { useState } from "react";
import MxIcon from "./MxIcon";

/**
 * Dismissible playback tips bar reading `theme.playTips` on the play theater page.
 */
export default function PlayTipsBanner({ tips }: { tips?: string | null }) {
  const [dismissed, setDismissed] = useState(false);
  const text = tips?.trim();
  if (!text || dismissed) return null;

  return (
    <div
      role="region"
      aria-label="播放提示"
      className="flex items-center justify-between gap-3 rounded-xl border border-blue-400/30 bg-blue-500/15 px-3.5 py-2 text-xs sm:text-sm text-blue-100"
    >
      <p className="flex min-w-0 flex-1 items-center gap-2 leading-relaxed">
        <MxIcon name="info" className="h-4 w-4 shrink-0 text-blue-300" />
        <span className="min-w-0">{text}</span>
      </p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="关闭播放提示"
        className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-lg text-blue-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300"
      >
        <MxIcon name="close" className="h-4 w-4" />
      </button>
    </div>
  );
}
