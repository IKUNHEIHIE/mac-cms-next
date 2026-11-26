"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { timeAgo } from "@/lib/maccms";
import MxIcon from "./MxIcon";

export type CommentRow = {
  commentId: number;
  commentName: string;
  commentTime: number;
  commentContent: string;
  commentUp: number;
};

/**
 * MXone comment composer and comment list card reusing `timeAgo` formatting.
 */
export default function CommentBox({
  rid,
  mid = 1,
  initial,
  canPost,
  userName,
}: {
  rid: number;
  mid?: number;
  initial: CommentRow[];
  canPost: boolean;
  userName?: string;
}) {
  const router = useRouter();
  const textareaId = useId();
  const [list, setList] = useState(initial);
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || busy) return;

    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rid, mid, content: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.msg === "string" ? data.msg : "提交失败");
      }
      if (data.comment) {
        setList((prev) => [data.comment, ...prev]);
      }
      setContent("");
      setStatus({ text: "评论成功" });
      router.refresh();
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : "提交失败",
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="pinglun" className="space-y-4">
      {canPost ? (
        <form onSubmit={submit} className="mx-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mx-accent text-xs font-bold text-white"
              >
                {userName?.slice(0, 1) || "我"}
              </span>
              <span className="text-sm font-medium text-mx-text">
                {userName || "会员用户"}
              </span>
            </div>
            <span className="text-xs tabular-nums text-mx-muted">
              {content.length} / 255
            </span>
          </div>

          <div>
            <label htmlFor={textareaId} className="sr-only">
              发表评论
            </label>
            <textarea
              id={textareaId}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="文明发言，理性评论…"
              maxLength={255}
              rows={3}
              className="w-full resize-y rounded-xl border border-mx-border bg-mx-soft/60 px-3.5 py-2.5 text-sm text-mx-text placeholder:text-mx-muted transition-colors focus:border-mx-accent focus:bg-mx-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-mx-accent/30"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              role="status"
              className={[
                "text-xs font-medium",
                status?.error ? "text-red-500" : "text-mx-accent",
              ].join(" ")}
            >
              {status?.text ?? ""}
            </p>
            <button
              type="submit"
              disabled={busy || !content.trim()}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-mx-accent px-5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-mx-accent-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              <MxIcon name="comment" className="h-4 w-4" />
              <span>{busy ? "提交中…" : "发表评论"}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="mx-card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm text-mx-muted">
          <span className="inline-flex items-center gap-2">
            <MxIcon name="comment" className="h-4 w-4 text-mx-accent" />
            <span>登录后即可参与影片讨论与互动</span>
          </span>
          <Link
            href="/user/login"
            className="mx-pill-active min-h-9 px-4 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            立即登录
          </Link>
        </div>
      )}

      {list.length > 0 ? (
        <ul className="space-y-3">
          {list.map((c) => (
            <li key={c.commentId} className="mx-card flex gap-3 p-4">
              <div
                aria-hidden="true"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-mx-border bg-mx-soft text-sm font-bold text-mx-accent"
              >
                {c.commentName?.slice(0, 1) || "客"}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-mx-text">
                    {c.commentName || "游客"}
                  </span>
                  <time suppressHydrationWarning className="text-xs text-mx-muted">
                    {timeAgo(c.commentTime)}
                  </time>
                </div>
                <p className="break-words whitespace-pre-wrap text-sm leading-relaxed text-mx-text">
                  {c.commentContent}
                </p>
                {c.commentUp > 0 ? (
                  <p className="inline-flex items-center gap-1 text-xs text-mx-muted">
                    <MxIcon name="heart" className="h-3.5 w-3.5 text-mx-accent" />
                    <span className="tabular-nums">{c.commentUp}</span>
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mx-card py-8 px-4 text-center text-sm text-mx-muted">
          还没有评论，来抢沙发吧～
        </div>
      )}
    </div>
  );
}
