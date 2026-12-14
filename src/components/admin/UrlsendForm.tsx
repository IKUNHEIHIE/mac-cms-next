"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export default function UrlsendForm({
  initial,
}: {
  initial: { baiduToken: string; siteUrl: string; autoPush: number };
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy("save");
    try {
      const res = await fetch("/api/admin/extra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlsend: values }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      toast.success("配置已保存");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "保存失败");
    } finally {
      setBusy("");
    }
  }

  async function push() {
    setBusy("push");
    try {
      const res = await fetch("/api/admin/urlsend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: values.baiduToken, siteUrl: values.siteUrl }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "推送失败");
      toast.success(`${data.msg}：${String(data.result || "").slice(0, 200)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "推送失败");
    } finally {
      setBusy("");
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>百度推送配置</CardTitle>
          <CardDescription>
            域名需已在百度搜索资源平台验证，推送仅对已验证域名生效。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="urlsend-site">站点地址</Label>
            <Input
              id="urlsend-site"
              value={values.siteUrl}
              onChange={(e) => setValues({ ...values, siteUrl: e.target.value })}
              placeholder="https://www.example.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="urlsend-token">百度搜索资源平台 Token</Label>
            <Input
              id="urlsend-token"
              value={values.baiduToken}
              onChange={(e) => setValues({ ...values, baiduToken: e.target.value })}
              placeholder="在百度搜索资源平台获取"
            />
          </div>
          <div className="flex items-center justify-between rounded-md border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="urlsend-autopush">采集后自动推送最新 URL</Label>
              <p className="text-xs text-muted-foreground">由定时任务或采集流程自动触发</p>
            </div>
            <Switch
              id="urlsend-autopush"
              checked={Boolean(values.autoPush)}
              onCheckedChange={(checked) => setValues({ ...values, autoPush: checked ? 1 : 0 })}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={Boolean(busy)}>
          <Save className="size-4" />
          {busy === "save" ? "保存中…" : "保存配置"}
        </Button>
        <Button type="button" variant="outline" onClick={push} disabled={Boolean(busy)}>
          <Send className="size-4" />
          {busy === "push" ? "推送中…" : "推送最新 20 条 URL"}
        </Button>
      </div>
    </form>
  );
}
