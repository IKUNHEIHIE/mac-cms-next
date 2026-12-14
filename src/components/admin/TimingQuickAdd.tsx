"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { TimingTask } from "@/lib/extraSettings";
import { WEEKDAY_LABELS } from "@/lib/timing";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type CollectSource = { id: number; name: string; url: string; format: "auto" | "json" | "xml" };

const CUSTOM_SOURCE = "__custom__";

export default function TimingQuickAdd({
  tasks,
  defaultApi,
  sources,
}: {
  tasks: TimingTask[];
  defaultApi: string;
  sources: CollectSource[];
}) {
  const router = useRouter();
  const [schedule, setSchedule] = useState<"daily" | "weekly">("daily");
  const [time, setTime] = useState("06:00");
  const [weekday, setWeekday] = useState(1);
  const initialSource = sources.find((s) => s.url === defaultApi) || sources[0];
  const [sourceId, setSourceId] = useState(initialSource ? String(initialSource.id) : "");
  const [sourceName, setSourceName] = useState(initialSource?.name || "");
  const [api, setApi] = useState(initialSource?.url || defaultApi);
  const [format, setFormat] = useState<"auto" | "json" | "xml">(initialSource?.format || "auto");
  const [pages, setPages] = useState(20);
  const [busy, setBusy] = useState(false);

  function changeSource(value: string) {
    const realVal = value === CUSTOM_SOURCE ? "" : value;
    setSourceId(realVal);
    const source = sources.find((s) => String(s.id) === realVal);
    if (source) {
      setSourceName(source.name);
      setApi(source.url);
      setFormat(source.format);
    } else {
      setSourceName("");
    }
  }

  function changeSchedule(value: "daily" | "weekly") {
    setSchedule(value);
    setPages(value === "weekly" ? 80 : 20);
  }

  async function add() {
    if (!api.trim()) {
      toast.error("请填写资源站接口");
      return;
    }
    setBusy(true);
    try {
      const hours = schedule === "daily" ? 24 : 168;
      const label = schedule === "daily" ? "每天采集当天影片" : "每周采集本周影片";
      const task: TimingTask = {
        id: `collect-${schedule}-${Date.now()}`,
        name: `${sourceName ? `${sourceName} · ` : ""}${label} ${time}`,
        action: "collect",
        sourceId: sourceId ? Number(sourceId) : 0,
        sourceName,
        schedule,
        time,
        weekdays: schedule === "weekly" ? [weekday] : [],
        intervalMinutes: schedule === "daily" ? 1440 : 10080,
        enabled: 1,
        params: JSON.stringify({
          api: api.trim(),
          pages,
          hours,
          ...(format === "auto" ? {} : { format }),
          ...(sourceId ? { sourceId: Number(sourceId) } : {}),
        }),
        lastRun: 0,
      };
      const res = await fetch("/api/admin/extra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timming: [...tasks, task] }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      toast.success(`已添加：${task.name}（采集最近 ${hours} 小时）`);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>快速添加采集计划</CardTitle>
        <CardDescription>
          每天任务自动采集最近 24 小时，每周任务自动采集最近 168 小时。可为多个资源站分别添加定时采集；需要多选星期或更多参数时，可在上方列表点击「编辑」调整。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <Label>采集源</Label>
            <Select value={sourceId || CUSTOM_SOURCE} onValueChange={changeSource}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={CUSTOM_SOURCE}>自定义接口</SelectItem>
                {sources.map((source) => (
                  <SelectItem key={source.id} value={String(source.id)}>
                    {source.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>执行频率</Label>
            <Select value={schedule} onValueChange={(v) => changeSchedule(v as "daily" | "weekly")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">每天</SelectItem>
                <SelectItem value="weekly">每周</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>执行时间</Label>
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>

          {schedule === "weekly" ? (
            <div className="space-y-1.5">
              <Label>星期</Label>
              <Select value={String(weekday)} onValueChange={(v) => setWeekday(Number(v))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WEEKDAY_LABELS.map((label, index) => (
                    <SelectItem key={label} value={String(index)}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>采集范围</Label>
              <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground">
                最近 24 小时
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>页数上限（每页 20 条）</Label>
            <Input
              type="number"
              min={1}
              max={100}
              value={pages}
              onChange={(e) => setPages(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>接口格式</Label>
            <Select value={format} onValueChange={(v) => setFormat(v as "auto" | "json" | "xml")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">自动</SelectItem>
                <SelectItem value="json">JSON</SelectItem>
                <SelectItem value="xml">XML</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 xl:col-span-2">
            <Label>资源站接口</Label>
            <Input value={api} onChange={(e) => setApi(e.target.value)} />
          </div>

          <div className="flex items-end">
            <Button type="button" onClick={add} disabled={busy} className="w-full">
              <Plus className="size-4" />
              {busy ? "保存中…" : "添加并启用"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
