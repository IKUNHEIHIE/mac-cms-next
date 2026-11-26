"use client";

import { useEffect, useRef, useState } from "react";
import MxIcon from "./MxIcon";

export type CustomPlayer = { file: string; kind: "html" | "js"; name?: string };

/**
 * Responsive 16:9 media player supporting HLS (`hls.js`), native HTML5 video,
 * custom collector host iframes, and fallback sandboxed external iframes.
 */
export default function Player({
  src,
  poster,
  title,
  from,
  custom,
}: {
  src: string;
  poster?: string;
  title?: string;
  from?: string;
  custom?: CustomPlayer;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [errorState, setErrorState] = useState<{ src: string; message: string } | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    const isHls = /\.m3u8(\?|$)/i.test(src);
    let destroy: (() => void) | undefined;

    if (isHls && !video.canPlayType("application/vnd.apple.mpegurl")) {
      let cancelled = false;
      import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (Hls.isSupported()) {
            const hls = new Hls({ enableWorker: true });
            hls.loadSource(src);
            hls.attachMedia(video);
            hls.on(Hls.Events.ERROR, (_e, data) => {
              if (data.fatal) {
                setErrorState({ src, message: "视频加载失败，请切换线路或稍后重试" });
              }
            });
            destroy = () => hls.destroy();
          } else {
            video.src = src;
          }
        })
        .catch(() => setErrorState({ src, message: "播放器加载失败" }));
      return () => {
        cancelled = true;
        destroy?.();
      };
    }

    video.src = src;
    return () => {
      video.removeAttribute("src");
    };
  }, [src]);

  if (!src) {
    return (
      <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-mx-border bg-slate-950 px-4 text-center text-white/85">
        <MxIcon name="info" className="h-8 w-8 text-mx-accent" />
        <p className="text-sm sm:text-base font-medium">抱歉，暂无播放地址</p>
      </div>
    );
  }

  if (custom) {
    const qs = new URLSearchParams({
      url: src,
      poster: poster || "",
      title: title || "",
      from: from || "",
    });
    const iframeSrc =
      custom.kind === "js"
        ? `/player/host?${new URLSearchParams({ file: custom.file, ...Object.fromEntries(qs) }).toString()}`
        : `${custom.file}${custom.file.includes("?") ? "&" : "?"}${qs.toString()}`;
    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
        <iframe
          src={iframeSrc}
          title={title || "播放器"}
          allowFullScreen
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-forms allow-popups allow-presentation"
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
    );
  }

  if (!/\.(m3u8|mp4|webm|ogg)(\?|$)/i.test(src) && /^https?:/i.test(src)) {
    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
        <iframe
          src={src}
          title={title || "播放器"}
          allowFullScreen
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
    );
  }

  const activeError = errorState?.src === src ? errorState.message : "";

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
      <video
        ref={videoRef}
        controls
        autoPlay
        playsInline
        preload="metadata"
        poster={poster}
        title={title}
        className="block h-full w-full bg-black object-contain"
      />
      {activeError ? (
        <div
          role="alert"
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/90 px-4 text-center text-white"
        >
          <MxIcon name="info" className="h-8 w-8 text-amber-400" />
          <p className="text-sm sm:text-base font-medium">{activeError}</p>
        </div>
      ) : null}
    </div>
  );
}
