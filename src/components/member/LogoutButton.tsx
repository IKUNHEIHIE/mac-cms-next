"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import MxIcon from "@/components/site/MxIcon";

/**
 * Member sign-out action calling `POST /api/user/logout` with in-flight busy guard.
 */
export default function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/user/logout", { method: "POST" });
      if (!res.ok) {
        throw new Error("退出失败，请重试");
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "退出失败，请重试");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={handleLogout}
        className={[
          "inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-mx-border bg-mx-soft/70 px-4 py-2 text-sm font-medium text-mx-text transition-colors hover:border-red-400/60 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <MxIcon name="back" className="h-4 w-4" />
        <span>{busy ? "退出中…" : "退出登录"}</span>
      </button>
      {error ? (
        <p role="status" aria-live="polite" className="text-center text-xs text-red-500">
          {error}
        </p>
      ) : null}
    </div>
  );
}
