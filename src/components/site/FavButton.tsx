"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import MxIcon from "./MxIcon";

/**
 * Interactive favorite toggle calling `/api/user/ulog` (`type: 1`) with immediate
 * state feedback and login redirect when unauthenticated.
 */
export default function FavButton({
  rid,
  mid = 1,
  loggedIn,
  initialFavorited = false,
}: {
  rid: number;
  mid?: number;
  loggedIn: boolean;
  initialFavorited?: boolean;
}) {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [favorited, setFavorited] = useState(initialFavorited);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function showStatus(text: string, error = false) {
    if (timerRef.current) clearTimeout(timerRef.current);
    setStatus({ text, error });
    timerRef.current = setTimeout(() => {
      setStatus(null);
    }, 2500);
  }

  async function toggleFav() {
    if (!loggedIn) {
      router.push("/user/login");
      return;
    }
    if (busy) return;

    const previous = favorited;
    setFavorited(!previous);
    setBusy(true);

    try {
      const res = await fetch("/api/user/ulog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: 1, mid, rid }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setFavorited(previous);
        router.push("/user/login");
        return;
      }
      if (!res.ok) {
        throw new Error(typeof data.msg === "string" ? data.msg : "收藏失败");
      }
      if (typeof data.favorited === "boolean") {
        setFavorited(data.favorited);
      }
      showStatus(
        typeof data.msg === "string" ? data.msg : !previous ? "收藏成功" : "已取消收藏",
      );
    } catch (e) {
      setFavorited(previous);
      showStatus(e instanceof Error ? e.message : "收藏失败", true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={toggleFav}
        aria-pressed={favorited}
        disabled={busy}
        className={[
          favorited ? "mx-pill-active" : "mx-pill",
          "min-h-10 px-4 text-sm disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent",
        ].join(" ")}
      >
        <MxIcon
          name={favorited ? "heartFill" : "heart"}
          className={["h-4 w-4", favorited ? "text-white" : "text-mx-accent"].join(" ")}
        />
        <span>{favorited ? "已收藏" : "收藏"}</span>
      </button>

      <span
        role="status"
        className={[
          "text-xs font-medium transition-opacity duration-150",
          status ? "opacity-100" : "pointer-events-none opacity-0 w-0 overflow-hidden",
          status?.error ? "text-red-500" : "text-mx-accent",
        ].join(" ")}
      >
        {status?.text ?? ""}
      </span>
    </span>
  );
}
