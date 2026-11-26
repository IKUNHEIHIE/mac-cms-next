"use client";

import { useEffect, useId, useRef, useState } from "react";
import { safeHref } from "@/lib/maccms";
import MxIcon from "./MxIcon";
import { attachDialogLightDismiss, CLOSED_BY_ANY_ATTR } from "./NoticeModal";

export type DomainModalProps = {
  open: boolean;
  onClose: () => void;
  siteUrl: string;
  mobileUrl: string;
  extraDomains: string[];
};

type DomainItem = {
  key: string;
  label: string;
  value: string;
  href: string;
};

function normalizeDomainHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) {
    return safeHref(trimmed, "");
  }
  if (/^[a-z0-9.-]+(?::\d+)?(?:\/.*)?$/i.test(trimmed)) {
    return safeHref(`https://${trimmed}`, "");
  }
  return "";
}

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
 * Native `<dialog>` listing main, mobile, and backup site URLs with one-click copy.
 */
export default function DomainModal({
  open,
  onClose,
  siteUrl,
  mobileUrl,
  extraDomains,
}: DomainModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAnnouncementRef = useRef("");

  const [statusState, setStatusState] = useState<{
    key: string;
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    return attachDialogLightDismiss(dialog);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const items: DomainItem[] = [];
  const mainTrimmed = (siteUrl || "").trim();
  if (mainTrimmed) {
    items.push({
      key: "main",
      label: "主站网址",
      value: mainTrimmed,
      href: normalizeDomainHref(mainTrimmed),
    });
  }

  const mobileTrimmed = (mobileUrl || "").trim();
  if (mobileTrimmed) {
    items.push({
      key: "mobile",
      label: "手机端网址",
      value: mobileTrimmed,
      href: normalizeDomainHref(mobileTrimmed),
    });
  }

  extraDomains.forEach((raw, idx) => {
    const val = raw.trim();
    if (!val) return;
    items.push({
      key: `extra-${idx}`,
      label: `备用网址 ${idx + 1}`,
      value: val,
      href: normalizeDomainHref(val),
    });
  });

  async function handleCopy(key: string, value: string) {
    if (!value) return;
    const container = dialogRef.current ?? document.body;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        ok = true;
      } else {
        ok = legacyCopy(value, container);
      }
    } catch {
      ok = legacyCopy(value, container);
    }

    if (timerRef.current) clearTimeout(timerRef.current);

    let msg = ok ? "已复制" : "复制失败";
    if (msg === lastAnnouncementRef.current) {
      msg += "\u00A0";
    }
    lastAnnouncementRef.current = msg;

    setStatusState({ key, ok, message: msg });
    timerRef.current = setTimeout(() => {
      setStatusState(null);
    }, 2000);
  }

  return (
    <dialog
      ref={dialogRef}
      {...CLOSED_BY_ANY_ATTR}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] max-w-none rounded-2xl border border-mx-border bg-mx-surface p-0 text-mx-text shadow-2xl"
    >
      <div className="flex flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-mx-border px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-mx-border bg-mx-soft text-mx-accent">
              <MxIcon name="globe" className="h-4 w-4" />
            </span>
            <h1 id={titleId} className="truncate text-base font-bold text-mx-text">
              最新可用网址
            </h1>
          </div>
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            aria-label="关闭网址弹窗"
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-mx-border bg-mx-soft text-mx-muted transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <MxIcon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65dvh] overflow-y-auto px-5 py-4 space-y-3">
          <p className="text-xs leading-relaxed text-mx-muted">
            建议收藏以下地址或使用浏览器书签保存，防止失联。
          </p>

          {items.length > 0 ? (
            <ul className="space-y-2.5">
              {items.map((item) => {
                const isCopied = statusState?.key === item.key && statusState.ok;
                const isFailed = statusState?.key === item.key && !statusState.ok;
                return (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-mx-border bg-mx-soft/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium text-mx-muted">{item.label}</div>
                      {item.href ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block truncate text-sm font-semibold text-mx-text hover:text-mx-accent"
                        >
                          {item.value}
                        </a>
                      ) : (
                        <span className="block truncate text-sm font-semibold text-mx-text">
                          {item.value}
                        </span>
                      )}
                    </div>

                    <div className="relative flex shrink-0 items-center gap-2">
                      <span
                        role="status"
                        className={[
                          "text-xs font-medium transition-opacity duration-150",
                          isCopied || isFailed
                            ? "opacity-100"
                            : "pointer-events-none opacity-0 w-0 overflow-hidden",
                          isFailed ? "text-red-500" : "text-mx-accent",
                        ].join(" ")}
                      >
                        {statusState?.key === item.key ? statusState.message : ""}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopy(item.key, item.value)}
                        aria-label={`复制 ${item.label}: ${item.value}`}
                        data-copied={isCopied ? "" : undefined}
                        data-failed={isFailed ? "" : undefined}
                        className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-xl border border-mx-border bg-mx-surface px-2.5 text-xs font-medium text-mx-text transition-colors hover:border-mx-accent hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                      >
                        <MxIcon name={isCopied ? "check" : "copy"} className="h-3.5 w-3.5" />
                        <span>{isCopied ? "已复制" : "复制"}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-xl border border-mx-border bg-mx-soft/50 px-4 py-6 text-center text-sm text-mx-muted">
              暂未配置额外域名
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
