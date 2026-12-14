"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function CjRunButton({ nodeid }: { nodeid: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cj", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeid }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "采集失败");
      toast.success(data.msg || "采集完成");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "采集失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" size="sm" onClick={run} disabled={busy}>
      <Play className="size-3.5" />
      {busy ? "采集中…" : "开始采集"}
    </Button>
  );
}
