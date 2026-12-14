"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function CollectNodeActions({
  nodeId,
  nodeName,
  format,
}: {
  nodeId: number;
  nodeName: string;
  format: "auto" | "json" | "xml";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"" | "full" | "current" | "week">("");
  const [msg, setMsg] = useState("");

  async function run(mode: "full" | "current" | "week") {
    setBusy(mode);
    setMsg("");
    try {
      if (mode === "full") {
        const res = await fetch("/api/admin/collect-all", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "start", nodeId }),
        });
        const data = await res.json();
        if (!res.ok || data.code === 0) throw new Error(data.msg || "启动失败");
        router.push(`/admin/collect-all?nodeId=${nodeId}`);
        return;
      }
      const res = await fetch("/api/admin/collect/node", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId, mode }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "采集失败");
      setMsg(data.msg);
      toast.success(data.msg);
      router.refresh();
    } catch (e) {
      const text = e instanceof Error ? e.message : "采集失败";
      setMsg(text);
      toast.error(text);
    } finally {
      setBusy("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <DialogTrigger asChild>
        <Button type="button" variant="secondary" size="sm" className="h-7 px-2 text-xs">
          采集
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>采集 · {nodeName}</DialogTitle>
          <DialogDescription>
            接口格式：{format === "auto" ? "自动识别" : format.toUpperCase()}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => run("full")}
            className="rounded-lg border p-4 text-left transition hover:bg-accent disabled:opacity-50"
          >
            <strong className="block text-sm">全量采集</strong>
            <span className="mt-1 block text-xs leading-5 text-muted-foreground">
              后台从第 1 页开始全量采集，可在进度页暂停/继续。
            </span>
            {busy === "full" ? <span className="mt-2 block text-xs text-primary">启动中…</span> : null}
          </button>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => run("current")}
            className="rounded-lg border p-4 text-left transition hover:bg-accent disabled:opacity-50"
          >
            <strong className="block text-sm">采集当前</strong>
            <span className="mt-1 block text-xs leading-5 text-muted-foreground">
              采集当前最新一页，约 20 条。
            </span>
            {busy === "current" ? <span className="mt-2 block text-xs text-primary">采集中…</span> : null}
          </button>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => run("week")}
            className="rounded-lg border p-4 text-left transition hover:bg-accent disabled:opacity-50"
          >
            <strong className="block text-sm">采集本周</strong>
            <span className="mt-1 block text-xs leading-5 text-muted-foreground">
              采集最近 168 小时的数据。
            </span>
            {busy === "week" ? <span className="mt-2 block text-xs text-primary">采集中…</span> : null}
          </button>
        </div>
        {msg ? <p className="text-sm text-muted-foreground">{msg}</p> : null}
      </DialogContent>
    </Dialog>
  );
}
