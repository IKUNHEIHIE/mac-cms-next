"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function RefreshButton() {
  const [busy, setBusy] = useState(false);

  async function handleRefresh() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/revalidate", { method: "POST" });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "刷新失败");
      toast.success(data.msg || "全站缓存已刷新");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "刷新失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" disabled={busy} onClick={handleRefresh}>
      <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} />
      {busy ? "刷新中…" : "刷新全站缓存"}
    </Button>
  );
}
