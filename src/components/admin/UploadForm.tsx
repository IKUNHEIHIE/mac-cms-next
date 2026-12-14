"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function UploadForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem("file") as HTMLInputElement;
    if (!input.files?.length) {
      toast.error("请先选择要上传的文件");
      return;
    }
    const fd = new FormData();
    fd.append("file", input.files[0]);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "上传失败");
      setUrl(data.url);
      toast.success("上传成功");
      input.value = "";
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "上传失败");
    } finally {
      setBusy(false);
    }
  }

  async function copyUrl() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("文件地址已复制");
    } catch {
      toast.error("复制失败，请手动选中复制");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>上传附件</CardTitle>
        <CardDescription>支持图片、视频或 m3u8 文件，单文件不超过 50MB。</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="upload-file">选择文件</Label>
            <Input id="upload-file" name="file" type="file" />
          </div>
          <Button type="submit" disabled={busy}>
            <Upload className="size-4" />
            {busy ? "上传中…" : "上传"}
          </Button>
          {url ? (
            <div className="space-y-1.5 rounded-md border bg-muted/40 p-3">
              <Label className="text-xs text-muted-foreground">文件地址</Label>
              <div className="flex gap-2">
                <Input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
                <Button type="button" variant="outline" size="icon" onClick={copyUrl} aria-label="复制地址">
                  <Copy className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
