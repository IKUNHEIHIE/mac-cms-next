"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";

export default function CollectControls({
  running,
  status,
  pid,
  nodeId,
}: {
  running: boolean;
  status: string;
  pid?: number;
  nodeId?: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [confirmRestart, setConfirmRestart] = useState(false);

  async function call(action: "start" | "pause" | "restart") {
    setBusy(action);
    try {
      const res = await fetch("/api/admin/collect-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, nodeId }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "操作失败");
      toast.success(data.msg || "操作已提交");
      setTimeout(() => router.refresh(), 1200);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "操作失败");
    } finally {
      setBusy("");
      setConfirmRestart(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!running ? (
        <Button
          type="button"
          disabled={Boolean(busy) || status === "done"}
          onClick={() => call("start")}
        >
          <Play className="size-4" />
          {busy === "start" ? "启动中…" : "继续采集"}
        </Button>
      ) : (
        <Button
          type="button"
          variant="destructive"
          disabled={Boolean(busy)}
          onClick={() => call("pause")}
        >
          <Pause className="size-4" />
          {busy === "pause" ? "暂停中…" : "暂停采集"}
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        disabled={Boolean(busy) || running}
        onClick={() => setConfirmRestart(true)}
      >
        <RotateCcw className="size-4" />
        {busy === "restart" ? "启动中…" : "重新采集"}
      </Button>
      {running && pid ? <Badge variant="secondary">PID {pid}</Badge> : null}

      <ConfirmDialog
        open={confirmRestart}
        onOpenChange={setConfirmRestart}
        title="重新开始全量采集"
        desc="重新采集会从第 1 页开始，已有影片会自动去重。确定继续吗？"
        confirmText="继续重新采集"
        isLoading={busy === "restart"}
        handleConfirm={() => call("restart")}
      />
    </div>
  );
}
