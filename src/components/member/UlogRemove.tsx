"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import MxIcon from "@/components/site/MxIcon";

/**
 * Interactive ulog-removal control backed by `POST /api/user/ulog`.
 */
export default function UlogRemove({
  rid,
  type = 1,
  label = "取消收藏",
  itemName,
}: {
  rid: number;
  type?: number;
  label?: string;
  itemName?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleRemove() {
    if (busy) return;
    setBusy(true);
    setError("");
    let redirecting = false;
    try {
      const res = await fetch("/api/user/ulog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, mid: 1, rid, action: "delete" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        redirecting = true;
        router.push("/user/login");
        return;
      }
      if (!res.ok || data.code === 0) {
        throw new Error(typeof data.msg === "string" ? data.msg : "操作失败");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    } finally {
      if (!redirecting) {
        setBusy(false);
      }
    }
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={handleRemove}
        aria-label={itemName ? `${label}：${itemName}` : label}
        className="inline-flex min-h-8 items-center justify-center gap-1 rounded-full border border-mx-border bg-mx-soft/75 px-3 py-1 text-xs font-medium text-mx-muted transition-colors hover:border-red-400/60 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
      >
        <MxIcon name="close" className="h-3.5 w-3.5" />
        <span>{busy ? "处理中…" : label}</span>
      </button>
      {error ? (
        <span role="status" className="text-[11px] text-red-500">
          {error}
        </span>
      ) : null}
    </div>
  );
}
