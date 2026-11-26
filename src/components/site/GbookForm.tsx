"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import MxIcon from "./MxIcon";

/**
 * Accessible MXone feedback & video report composer backed by `POST /api/gbook`.
 */
export default function GbookForm({ defaultContent = "" }: { defaultContent?: string }) {
  const router = useRouter();
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const nameId = `${baseId}-name`;
  const contentId = `${baseId}-content`;
  const contentHelpId = `${baseId}-content-help`;
  const contentErrorId = `${baseId}-content-error`;

  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [name, setName] = useState("");
  const [content, setContent] = useState(defaultContent);
  const [touchedContent, setTouchedContent] = useState(false);
  const [contentError, setContentError] = useState("");
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  function validateContent(value: string): string {
    if (!value.trim()) return "请输入留言或报错内容。";
    return "";
  }

  function handleContentBlur() {
    if (!touchedContent) return;
    setContentError(validateContent(content));
  }

  function handleContentChange(nextValue: string) {
    setContent(nextValue);
    setTouchedContent(true);
    if (contentError && !validateContent(nextValue)) {
      setContentError("");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = validateContent(content);
    if (err) {
      setTouchedContent(true);
      setContentError(err);
      setStatus(null);
      contentRef.current?.focus();
      return;
    }
    if (busy) return;

    setBusy(true);
    setContentError("");
    setStatus(null);
    try {
      const res = await fetch("/api/gbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), content: content.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.msg === "string" ? data.msg : "提交失败，请稍后重试");
      }
      setContent("");
      setTouchedContent(false);
      setStatus({ text: "留言成功，感谢您的反馈！" });
      router.refresh();
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : "提交失败，请稍后重试",
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  const describedBy = contentError ? `${contentHelpId} ${contentErrorId}` : contentHelpId;

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby={headingId}
      className="mx-card p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-mx-border pb-3">
        <h2 id={headingId} className="flex items-center gap-2 text-base sm:text-lg font-bold text-mx-text">
          <MxIcon name="comment" className="h-5 w-5 text-mx-accent" />
          <span>提交留言 / 报错</span>
        </h2>
        <span className="text-xs text-mx-muted">提交后即时生效展示</span>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-1.5">
          <label htmlFor={nameId} className="block text-sm font-medium text-mx-text">
            您的称呼（选填）
          </label>
          <input
            id={nameId}
            name="name"
            type="text"
            autoComplete="nickname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={30}
            enterKeyHint="next"
            placeholder="默认显示为「游客」"
            className="min-h-11 w-full sm:max-w-sm rounded-xl border border-mx-border bg-mx-soft/60 px-3.5 py-2 text-base sm:text-sm text-mx-text placeholder:text-mx-muted transition-colors focus:border-mx-accent focus:bg-mx-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-mx-accent/30"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={contentId} className="block text-sm font-medium text-mx-text">
              留言内容 <span aria-hidden="true" className="text-red-500">*</span>
            </label>
            <span className="text-xs tabular-nums text-mx-muted">
              {content.length} / 255
            </span>
          </div>

          <p id={contentHelpId} className="text-xs text-mx-muted">
            请描述想看的影片名称、播放报错的剧集或建议（最多 255 字）。
          </p>

          <textarea
            ref={contentRef}
            id={contentId}
            name="content"
            required
            rows={4}
            maxLength={255}
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            onBlur={handleContentBlur}
            aria-invalid={contentError ? "true" : "false"}
            aria-describedby={describedBy}
            placeholder="例如：《影片名称》第 3 集无法播放，请帮忙核查线路…"
            className={[
              "w-full resize-y rounded-xl border bg-mx-soft/60 px-3.5 py-2.5 text-base sm:text-sm text-mx-text placeholder:text-mx-muted transition-colors focus:bg-mx-surface focus:outline-none focus-visible:ring-2",
              contentError
                ? "border-red-500 focus:border-red-500 focus-visible:ring-red-500/25"
                : "border-mx-border focus:border-mx-accent focus-visible:ring-mx-accent/30",
            ].join(" ")}
          />

          {contentError ? (
            <p id={contentErrorId} className="flex items-center gap-1.5 text-xs font-medium text-red-500">
              <MxIcon name="info" className="h-3.5 w-3.5 shrink-0" />
              <span>{contentError}</span>
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p
          role="status"
          aria-live="polite"
          className={[
            "min-h-5 text-xs sm:text-sm font-medium",
            status?.error ? "text-red-500" : "text-mx-accent",
          ].join(" ")}
        >
          {status?.text ?? ""}
        </p>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-mx-accent px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-mx-accent-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          <MxIcon name="comment" className="h-4 w-4" />
          <span>{busy ? "提交中…" : "提交留言"}</span>
        </button>
      </div>
    </form>
  );
}
