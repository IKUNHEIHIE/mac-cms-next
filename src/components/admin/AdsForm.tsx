"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { AdsConfig, AdSlotConfig } from "@/lib/extraSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

const LABELS: Record<keyof AdsConfig, string> = {
  home: "首页横幅",
  list: "分类列表页",
  search: "搜索结果页",
  detailRight: "详情页右侧",
  playBottom: "播放页底部",
};

function SlotEditor({
  name,
  value,
  onChange,
}: {
  name: string;
  value: AdSlotConfig;
  onChange: (v: AdSlotConfig) => void;
}) {
  const set = (k: keyof AdSlotConfig, v: string | number) => onChange({ ...value, [k]: v });
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-base">{name}</CardTitle>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>启用</span>
          <Switch
            checked={Boolean(value.enabled)}
            onCheckedChange={(checked) => set("enabled", checked ? 1 : 0)}
          />
        </label>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Input value={value.title} onChange={(e) => set("title", e.target.value)} placeholder="标题（文字广告）" />
          <Input value={value.sub} onChange={(e) => set("sub", e.target.value)} placeholder="副标题" />
          <Input value={value.pic} onChange={(e) => set("pic", e.target.value)} placeholder="图片地址（填了图片则显示图片）" className="md:col-span-2" />
          <Input value={value.link} onChange={(e) => set("link", e.target.value)} placeholder="跳转链接，如 https://... 或 /vod/type/1" className="md:col-span-2" />
          <Input value={value.text} onChange={(e) => set("text", e.target.value)} placeholder="文字广告内容" className="md:col-span-2" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdsForm({ ads }: { ads: AdsConfig }) {
  const router = useRouter();
  const [state, setState] = useState<AdsConfig>(ads);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/extra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ads: state }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      setOk(true);
      setMsg("广告设置已保存");
      toast.success("广告设置已保存");
      router.refresh();
    } catch (err) {
      setOk(false);
      const text = err instanceof Error ? err.message : "保存失败";
      setMsg(text);
      toast.error(text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      {(Object.keys(LABELS) as (keyof AdsConfig)[]).map((key) => (
        <SlotEditor key={key} name={LABELS[key]} value={state[key]} onChange={(v) => setState({ ...state, [key]: v })} />
      ))}
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={busy}>
          {busy ? "保存中…" : "保存广告设置"}
        </Button>
        {msg ? <span className={`text-sm ${ok ? "text-emerald-600" : "text-destructive"}`}>{msg}</span> : null}
      </div>
    </form>
  );
}
