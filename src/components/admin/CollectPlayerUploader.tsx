"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/confirm-dialog";

export default function CollectPlayerUploader({
  collectId,
  initial,
}: {
  collectId: number;
  initial: { name: string; from: string; file: string; type: string; status: number };
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initial.name);
  const [fromCodes, setFromCodes] = useState(initial.from);
  const [busy, setBusy] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);

  async function suggest() {
    setBusy("suggest");
    try {
      const res = await fetch(`/api/admin/collect/player?nodeId=${collectId}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "获取失败");
      setFromCodes(data.suggestedFrom || "");
      toast.success(data.suggestedFrom ? `已获取线路标识：${data.suggestedFrom}` : "接口未返回可用的线路标识");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "获取失败");
    } finally {
      setBusy("");
    }
  }

  async function upload() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      toast.error("请选择播放器文件");
      return;
    }
    setBusy("upload");
    try {
      const fd = new FormData();
      fd.append("nodeId", String(collectId));
      fd.append("name", name || file.name);
      fd.append("fromCodes", fromCodes);
      fd.append("file", file);
      const res = await fetch("/api/admin/collect/player", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "上传失败");
      toast.success(data.msg || "上传并绑定成功");
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "上传失败");
    } finally {
      setBusy("");
    }
  }

  async function remove() {
    setBusy("remove");
    try {
      const res = await fetch(`/api/admin/collect/player?nodeId=${collectId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "移除失败");
      toast.success(data.msg || "已移除播放器");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "移除失败");
    } finally {
      setBusy("");
      setConfirmRemove(false);
    }
  }

  const active = initial.status === 1 && initial.file;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle>节点播放器</CardTitle>
          <CardDescription>
            为该采集节点单独上传播放器，仅影响本节点线路。未上传时使用系统默认 HLS 播放器。
          </CardDescription>
        </div>
        <Badge variant={active ? "default" : "secondary"}>
          {active ? `已启用：${initial.name || initial.type}` : "未配置"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {active ? (
          <div className="flex flex-wrap items-center gap-3 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <Button variant="link" size="sm" className="h-auto p-0" asChild>
              <a href={initial.file} target="_blank" rel="noreferrer" download>
                <Download className="size-3.5" />
                下载播放器文件
              </a>
            </Button>
            <Badge variant="outline">类型 {initial.type}</Badge>
            <span className="text-xs text-muted-foreground">线路 {initial.from || "未限制"}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmRemove(true)}
              disabled={Boolean(busy)}
              className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
              移除播放器
            </Button>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label>播放器名称</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：量子专属播放器"
            />
          </div>
          <div className="space-y-1.5">
            <Label>适用线路标识（逗号分隔）</Label>
            <div className="flex gap-2">
              <Input
                value={fromCodes}
                onChange={(e) => setFromCodes(e.target.value)}
                placeholder="如 liangzi,lzm3u8"
              />
              <Button type="button" variant="outline" onClick={suggest} disabled={Boolean(busy)}>
                <Sparkles className="size-4" />
                {busy === "suggest" ? "获取中…" : "自动获取"}
              </Button>
            </div>
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label>播放器文件（.html / .htm / .js，≤10MB）</Label>
            <Input ref={fileRef} type="file" accept=".html,.htm,.js" />
            <p className="text-xs leading-6 text-muted-foreground">
              HTML 播放器会以 iframe 打开，并收到 query 参数 <code>url</code>、<code>poster</code>、<code>title</code>、<code>from</code>；
              JS 播放器会加载到内置宿主页，读取 <code>window.MAC_PLAYER</code> 并渲染到 <code>#player-container</code>。
            </p>
          </div>
        </div>

        <div>
          <Button type="button" onClick={upload} disabled={Boolean(busy)}>
            <Upload className="size-4" />
            {busy === "upload" ? "上传中…" : "上传并绑定播放器"}
          </Button>
        </div>

        <ConfirmDialog
          open={confirmRemove}
          onOpenChange={setConfirmRemove}
          title="移除节点播放器"
          desc="确定移除该节点的专属播放器吗？移除后将回退到系统默认 HLS 播放器。"
          confirmText="移除"
          destructive
          isLoading={busy === "remove"}
          handleConfirm={remove}
        />
      </CardContent>
    </Card>
  );
}
