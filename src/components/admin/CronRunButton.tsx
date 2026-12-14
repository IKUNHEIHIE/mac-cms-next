"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function CronRunButton() {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "due" | "force">("");

  async function run(force: boolean) {
    setBusy(force ? "force" : "due");
    try {
      const res = await fetch(`/api/cron${force ? "?force=1" : ""}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "执行失败");
      toast.success(data.msg || "执行完成");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "执行失败");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" disabled={Boolean(busy)} onClick={() => run(false)}>
        <Play className="size-4" />
        {busy === "due" ? "执行中…" : "执行到期任务"}
      </Button>
      <Button type="button" variant="outline" disabled={Boolean(busy)} onClick={() => run(true)}>
        <Zap className="size-4" />
        {busy === "force" ? "执行中…" : "强制运行全部启用任务"}
      </Button>
    </div>
  );
}
