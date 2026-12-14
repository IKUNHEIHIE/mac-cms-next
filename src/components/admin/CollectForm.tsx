"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock, Download, FolderPlus } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function CollectForm({ defaultApi }: { defaultApi: string }) {
  const router = useRouter();
  const [api, setApi] = useState(defaultApi);
  const [pages, setPages] = useState(3);
  const [startPage, setStartPage] = useState(1);
  const [typeId, setTypeId] = useState("");
  const [format, setFormat] = useState<"auto" | "json" | "xml">("auto");
  const [markLevel, setMarkLevel] = useState(true);
  const [busy, setBusy] = useState<"" | "types" | "collect" | "day" | "week">("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(action: "types" | "collect", hours?: number) {
    setBusy(hours === 24 ? "day" : hours === 168 ? "week" : action);
    setResult(null);
    try {
      const res = await fetch("/api/admin/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          api,
          pages: hours ? 100 : pages,
          startPage: hours ? 1 : startPage,
          hours,
          format,
          typeId: typeId ? Number(typeId) : undefined,
          markLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "采集失败");
      setResult({ ok: true, text: data.msg });
      toast.success(data.msg);
      router.refresh();
    } catch (e) {
      const text = e instanceof Error ? e.message : "采集失败";
      setResult({ ok: false, text });
      toast.error(text);
    } finally {
      setBusy("");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>立即采集参数</CardTitle>
        <CardDescription>
          兼容苹果CMS v10 JSON / XML 接口，例如 https://lzizy.net/api.php/provide/vod/
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-1.5 lg:col-span-2">
            <Label htmlFor="collect-api">资源站接口地址</Label>
            <Input
              id="collect-api"
              value={api}
              onChange={(e) => setApi(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="collect-pages">采集页数（每页 20 条）</Label>
            <Input
              id="collect-pages"
              type="number"
              min={1}
              max={30}
              value={pages}
              onChange={(e) => setPages(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="collect-start">起始页</Label>
            <Input
              id="collect-start"
              type="number"
              min={1}
              value={startPage}
              onChange={(e) => setStartPage(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>接口格式</Label>
            <Select value={format} onValueChange={(v) => setFormat(v as "auto" | "json" | "xml")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">自动识别 JSON / XML</SelectItem>
                <SelectItem value="json">JSON</SelectItem>
                <SelectItem value="xml">XML</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">XML 模式会自动附加 at=xml 参数</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="collect-type-id">只采集指定分类 ID（选填）</Label>
            <Input
              id="collect-type-id"
              value={typeId}
              onChange={(e) => setTypeId(e.target.value)}
              placeholder="如 1（电影片）"
            />
          </div>

          <div className="flex items-center gap-2 pt-1 lg:col-span-2">
            <Checkbox
              id="collect-mark-level"
              checked={markLevel}
              onCheckedChange={(checked) => setMarkLevel(Boolean(checked))}
            />
            <Label htmlFor="collect-mark-level" className="font-normal">
              将前 12 条设为首页轮播推荐
            </Label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => run("types")} disabled={Boolean(busy)}>
            <FolderPlus className="size-4" />
            {busy === "types" ? "导入中…" : "① 导入分类"}
          </Button>
          <Button type="button" onClick={() => run("collect")} disabled={Boolean(busy)}>
            <Download className="size-4" />
            {busy === "collect" ? "采集中，请稍候…" : "② 开始采集"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => run("collect", 24)} disabled={Boolean(busy)}>
            <Clock className="size-4" />
            {busy === "day" ? "采集中…" : "采集当天（24小时）"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => run("collect", 168)} disabled={Boolean(busy)}>
            <CalendarDays className="size-4" />
            {busy === "week" ? "采集中…" : "采集本周（168小时）"}
          </Button>
        </div>

        {result ? (
          <Alert variant={result.ok ? "default" : "destructive"}>
            <AlertDescription>{result.text}</AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
