"use client";

import { useEffect, useId, useRef } from "react";
import type { HTMLAttributes } from "react";
import MxIcon from "./MxIcon";

export const CLOSED_BY_ANY_ATTR = {
  closedby: "any",
} as HTMLAttributes<HTMLDialogElement>;

/**
 * Fallback light-dismiss listener for browsers lacking `<dialog closedby="any">`.
 * Requires both pointerdown and pointerup outside the dialog box so text-selection
 * drags ending on the backdrop do not unintentionally close the dialog.
 */
export function attachDialogLightDismiss(dialog: HTMLDialogElement): () => void {
  if ("closedBy" in HTMLDialogElement.prototype) {
    return () => {};
  }

  const isOutside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  let pressedOutside = false;
  const onPointerDown = (e: PointerEvent) => {
    pressedOutside = isOutside(e);
  };
  const onPointerUp = (e: PointerEvent) => {
    if (pressedOutside && isOutside(e)) {
      dialog.close();
    }
    pressedOutside = false;
  };
  const onPointerCancel = () => {
    pressedOutside = false;
  };

  dialog.addEventListener("pointerdown", onPointerDown);
  dialog.addEventListener("pointerup", onPointerUp);
  dialog.addEventListener("pointercancel", onPointerCancel);

  return () => {
    dialog.removeEventListener("pointerdown", onPointerDown);
    dialog.removeEventListener("pointerup", onPointerUp);
    dialog.removeEventListener("pointercancel", onPointerCancel);
  };
}

function hashNoticeText(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `mxone_notice_${(hash >>> 0).toString(36)}`;
}

export type NoticeModalProps = {
  popupNotice: number;
  notice: string;
  siteName?: string;
};

/**
 * Native modal announcement popup shown when `theme.popupNotice === 1` and
 * `theme.notice` is non-empty, remembering dismissal per announcement hash.
 */
export default function NoticeModal({ popupNotice, notice, siteName }: NoticeModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trimmedNotice = (notice || "").trim();
  const enabled = Number(popupNotice) === 1 && trimmedNotice.length > 0;
  const storageKey = enabled ? hashNoticeText(trimmedNotice) : "";

  useEffect(() => {
    if (!enabled) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const cleanup = attachDialogLightDismiss(dialog);

    let dismissed = false;
    try {
      dismissed = localStorage.getItem(storageKey) === "1";
    } catch {
      dismissed = false;
    }

    if (!dismissed && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      cleanup();
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [enabled, storageKey]);

  if (!enabled) return null;

  function dismissForever() {
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // Ignore storage failures in restricted browsing modes
    }
    dialogRef.current?.close();
  }

  function closeOnce() {
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      {...CLOSED_BY_ANY_ATTR}
      aria-labelledby={titleId}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] max-w-none rounded-2xl border border-mx-border bg-mx-surface p-0 text-mx-text shadow-2xl"
    >
      <div className="flex flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-mx-border px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-mx-border bg-mx-soft text-mx-accent">
              <MxIcon name="info" className="h-4 w-4" />
            </span>
            <h1 id={titleId} className="truncate text-base font-bold text-mx-text">
              {siteName ? `${siteName} · 站点公告` : "站点公告"}
            </h1>
          </div>
          <button
            type="button"
            onClick={closeOnce}
            aria-label="关闭公告"
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-mx-border bg-mx-soft text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <MxIcon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60dvh] overflow-y-auto px-5 py-4">
          <p className="text-sm leading-relaxed text-mx-text whitespace-pre-line">
            {trimmedNotice}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-mx-border px-5 py-3.5 bg-mx-soft/40 rounded-b-2xl">
          <button
            type="button"
            onClick={closeOnce}
            className="inline-flex min-h-9 items-center justify-center rounded-xl border border-mx-border bg-mx-surface px-4 py-1.5 text-sm font-medium text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            稍后再看
          </button>
          <button
            type="button"
            autoFocus
            onClick={dismissForever}
            className="inline-flex min-h-9 items-center justify-center rounded-xl bg-mx-accent px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-mx-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            我记住啦
          </button>
        </div>
      </div>
    </dialog>
  );
}
