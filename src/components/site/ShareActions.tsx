/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { safeHref } from "@/lib/maccms";
import MxIcon from "./MxIcon";
import { attachDialogLightDismiss, CLOSED_BY_ANY_ATTR } from "./NoticeModal";

function legacyCopy(text: string, container: HTMLElement = document.body): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  container.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

/**
 * Play/detail share action bar with one-click clipboard copy and a native `<dialog>`
 * QR code modal generated client-side via `qrcode`.
 */
export default function ShareActions({
  title,
  detailPath,
  episodeName,
}: {
  title: string;
  detailPath?: string;
  episodeName?: string;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const lastAnnouncementRef = useRef("");

  const [copyState, setCopyState] = useState<{ ok: boolean; message: string } | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrUrl, setQrUrl] = useState("");
  const [qrError, setQrError] = useState("");

  useEffect(() => {
    mountedRef.current = true;
    const dialog = dialogRef.current;
    const cleanup = dialog ? attachDialogLightDismiss(dialog) : undefined;
    return () => {
      mountedRef.current = false;
      cleanup?.();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function resolveShareUrl(): string {
    if (typeof window === "undefined") return "";
    if (!detailPath) return window.location.href;
    const safePath = safeHref(detailPath, "");
    if (!safePath) return window.location.href;
    try {
      return new URL(safePath, window.location.origin).toString();
    } catch {
      return window.location.href;
    }
  }

  async function handleCopyShare() {
    const shareUrl = resolveShareUrl();
    if (!shareUrl) return;

    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        ok = true;
      } else {
        ok = legacyCopy(shareUrl);
      }
    } catch {
      ok = legacyCopy(shareUrl);
    }

    if (timerRef.current) clearTimeout(timerRef.current);

    let message = ok ? "已复制" : "复制失败";
    if (message === lastAnnouncementRef.current) {
      message += "\u00A0";
    }
    lastAnnouncementRef.current = message;

    setCopyState({ ok, message });
    timerRef.current = setTimeout(() => {
      setCopyState(null);
    }, 2000);
  }

  async function openQrDialog() {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const targetUrl = typeof window !== "undefined" ? window.location.href : "";
    setQrUrl(targetUrl);
    setQrError("");
    if (!dialog.open) {
      dialog.showModal();
    }

    try {
      const { default: QRCode } = await import("qrcode");
      const dataUrl = await QRCode.toDataURL(targetUrl, {
        width: 240,
        margin: 2,
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
      });
      if (!mountedRef.current) return;
      setQrDataUrl(dataUrl);
    } catch {
      if (!mountedRef.current) return;
      setQrDataUrl("");
      setQrError("二维码生成失败，请直接复制页面链接");
    }
  }

  const isCopied = Boolean(copyState?.ok);
  const isFailed = copyState !== null && !copyState.ok;

  return (
    <>
      <div className="inline-flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyShare}
            data-copied={isCopied ? "" : undefined}
            data-failed={isFailed ? "" : undefined}
            className="mx-pill min-h-9 px-3 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <MxIcon
              name={isCopied ? "check" : "share"}
              className="h-4 w-4 text-mx-accent"
            />
            <span>{isCopied ? "已复制链接" : "复制分享"}</span>
          </button>
          <span
            role="status"
            className={[
              "text-xs font-medium transition-opacity duration-150",
              copyState ? "opacity-100" : "pointer-events-none opacity-0 w-0 overflow-hidden",
              isFailed ? "text-red-500" : "text-mx-accent",
            ].join(" ")}
          >
            {copyState?.message ?? ""}
          </span>
        </span>

        <button
          type="button"
          onClick={openQrDialog}
          className="mx-pill min-h-9 px-3 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          <MxIcon name="qrcode" className="h-4 w-4 text-mx-accent" />
          <span>手机扫码</span>
        </button>
      </div>

      <dialog
        ref={dialogRef}
        {...CLOSED_BY_ANY_ATTR}
        aria-labelledby={titleId}
        className="m-auto w-[min(22rem,calc(100vw-2rem))] max-w-none rounded-2xl border border-mx-border bg-mx-surface p-0 text-mx-text shadow-2xl"
      >
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-mx-border px-5 py-3.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-mx-border bg-mx-soft text-mx-accent">
                <MxIcon name="qrcode" className="h-4 w-4" />
              </span>
              <h2 id={titleId} className="truncate text-base font-bold text-mx-text">
                手机扫码观看
              </h2>
            </div>

            <button
              type="button"
              autoFocus
              onClick={() => dialogRef.current?.close()}
              aria-label="关闭扫码弹窗"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-mx-border bg-mx-soft text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              <MxIcon name="close" className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-col items-center gap-3 px-5 py-5 text-center">
            <p className="line-clamp-2 text-sm font-semibold text-mx-text">
              {title}
              {episodeName ? ` · ${episodeName}` : ""}
            </p>

            {qrDataUrl ? (
              <div className="rounded-2xl border border-mx-border bg-white p-3 shadow-xs">
                <img
                  src={qrDataUrl}
                  alt={`${title} 扫码观看二维码`}
                  width={200}
                  height={200}
                  className="block h-48 w-48"
                />
              </div>
            ) : qrError ? (
              <div className="rounded-xl border border-mx-border bg-mx-soft px-4 py-6 text-xs text-red-500">
                {qrError}
              </div>
            ) : (
              <div className="flex h-48 w-48 items-center justify-center rounded-2xl border border-mx-border bg-mx-soft text-xs text-mx-muted">
                正在生成二维码…
              </div>
            )}

            <p className="text-xs text-mx-muted">使用手机相机或浏览器扫码继续播放</p>

            {qrUrl ? (
              <p className="w-full truncate rounded-lg border border-mx-border bg-mx-soft/60 px-2.5 py-1.5 text-[11px] text-mx-muted">
                {qrUrl}
              </p>
            ) : null}
          </div>
        </div>
      </dialog>
    </>
  );
}
