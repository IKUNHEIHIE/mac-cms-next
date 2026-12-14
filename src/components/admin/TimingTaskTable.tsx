"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import { Play, Pencil, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import type { TimingTask } from "@/lib/extraSettings";
import { fmtTime } from "@/lib/maccms";
import { WEEKDAY_LABELS, normalizeWeekdays, timingScheduleLabel } from "@/lib/timing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/confirm-dialog";

export type TimingCollectSource = {
  id: number;
  name: string;
  url: string;
  format: "auto" | "json" | "xml";
};

type CollectParams = {
  api: string;
  pages: number;
  hours: string;
  typeId: string;
  format: "auto" | "json" | "xml";
  markLevel: boolean;
  sourceId: string;
};

type DraftState = {
  id: string;
  name: string;
  action: TimingTask["action"];
  schedule: "interval" | "daily" | "weekly";
  time: string;
  weekdays: number[];
  intervalMinutes: number;
  enabled: number;
  collect: CollectParams;
  rawParams: string;
};

const ACTION_LABELS: Record<TimingTask["action"], string> = {
  collect: "采集影片",
  revalidate: "刷新缓存",
  resetHits: "清零点击",
};

const CUSTOM_SOURCE = "__custom__";

function parseCollectParams(task: TimingTask, sources: TimingCollectSource[], defaultApi: string): CollectParams {
  let obj: Record<string, unknown> = {};
  try {
    obj = task.params ? (JSON.parse(task.params) as Record<string, unknown>) : {};
  } catch {}
  const api = typeof obj.api === "string" && obj.api.trim() ? obj.api.trim() : defaultApi;
  const matched =
    sources.find((s) => s.id === Number(obj.sourceId || task.sourceId)) ||
    sources.find((s) => s.url === api);
  const rawFormat = String(obj.format || matched?.format || "auto");
  const format = rawFormat === "json" || rawFormat === "xml" ? rawFormat : "auto";
  return {
    api,
    pages: Math.max(1, Math.min(100, Number(obj.pages) || (task.schedule === "weekly" ? 80 : 20))),
    hours: obj.hours !== undefined && obj.hours !== null && String(obj.hours) !== "" ? String(obj.hours) : "",
    typeId: obj.typeId !== undefined && obj.typeId !== null && String(obj.typeId) !== "" ? String(obj.typeId) : "",
    format,
    markLevel: Boolean(obj.markLevel),
    sourceId: matched ? String(matched.id) : "",
  };
}

function toDraft(task: TimingTask, sources: TimingCollectSource[], defaultApi: string): DraftState {
  const schedule = task.schedule || "interval";
  return {
    id: task.id,
    name: task.name,
    action: task.action,
    schedule,
    time: task.time || "06:00",
    weekdays:
      schedule === "weekly"
        ? normalizeWeekdays(task.weekdays).length
          ? normalizeWeekdays(task.weekdays)
          : [1]
        : normalizeWeekdays(task.weekdays),
    intervalMinutes: Math.max(1, Number(task.intervalMinutes) || 60),
    enabled: task.enabled ? 1 : 0,
    collect: parseCollectParams(task, sources, defaultApi),
    rawParams: task.params || "",
  };
}

function buildUpdatedTask(orig: TimingTask, draft: DraftState, sources: TimingCollectSource[]): TimingTask {
  let params = draft.rawParams.trim();
  let sourceId = orig.sourceId;
  let sourceName = orig.sourceName;

  if (draft.action === "collect") {
    const matched = sources.find((s) => String(s.id) === draft.collect.sourceId);
    sourceId = matched ? matched.id : 0;
    sourceName = matched ? matched.name : "";
    const payload: Record<string, unknown> = {
      api: draft.collect.api.trim(),
      pages: Math.max(1, Math.min(100, Number(draft.collect.pages) || 1)),
    };
    const hoursNum = Number(draft.collect.hours);
    if (draft.collect.hours.trim() !== "" && Number.isFinite(hoursNum) && hoursNum > 0) {
      payload.hours = Math.min(720, Math.floor(hoursNum));
    }
    const typeIdNum = Number(draft.collect.typeId);
    if (draft.collect.typeId.trim() !== "" && Number.isInteger(typeIdNum) && typeIdNum > 0) {
      payload.typeId = typeIdNum;
    }
    if (draft.collect.format !== "auto") {
      payload.format = draft.collect.format;
    }
    if (draft.collect.markLevel) {
      payload.markLevel = true;
    }
    if (sourceId > 0) {
      payload.sourceId = sourceId;
    }
    params = JSON.stringify(payload);
  } else {
    sourceId = undefined;
    sourceName = undefined;
  }

  const weekdays =
    draft.schedule === "weekly"
      ? normalizeWeekdays(draft.weekdays).length
        ? normalizeWeekdays(draft.weekdays)
        : [1]
      : [];

  return {
    ...orig,
    name: draft.name.trim() || orig.name,
    action: draft.action,
    schedule: draft.schedule,
    time: draft.schedule === "interval" ? undefined : draft.time || "06:00",
    weekdays,
    intervalMinutes:
      draft.schedule === "daily"
        ? 1440
        : draft.schedule === "weekly"
          ? 10080
          : Math.max(1, Math.floor(Number(draft.intervalMinutes) || 60)),
    enabled: draft.enabled ? 1 : 0,
    params,
    ...(sourceId !== undefined ? { sourceId } : {}),
    ...(sourceName !== undefined ? { sourceName } : {}),
  };
}

export default function TimingTaskTable({
  tasks,
  sources,
  defaultApi,
}: {
  tasks: TimingTask[];
  sources: TimingCollectSource[];
  defaultApi: string;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimingTask | null>(null);

  async function persistTasks(nextTasks: TimingTask[], successText: string, markerId: string) {
    setBusyId(markerId);
    try {
      const res = await fetch("/api/admin/extra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timming: nextTasks }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      toast.success(successText);
      router.refresh();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "保存失败");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(task: TimingTask) {
    if (editingId === task.id) {
      setEditingId(null);
      setDraft(null);
      return;
    }
    setEditingId(task.id);
    setDraft(toDraft(task, sources, defaultApi));
  }

  async function saveEdit() {
    if (!draft || !editingId) return;
    if (draft.action === "collect" && !draft.collect.api.trim()) {
      toast.error("请填写资源站接口地址");
      return;
    }
    const nextTasks = tasks.map((t) => (t.id === editingId ? buildUpdatedTask(t, draft, sources) : t));
    const ok = await persistTasks(nextTasks, `已更新任务：${draft.name.trim() || editingId}`, editingId);
    if (ok) {
      setEditingId(null);
      setDraft(null);
    }
  }

  async function toggleEnabled(task: TimingTask) {
    const nextEnabled = task.enabled ? 0 : 1;
    const nextTasks = tasks.map((t) => (t.id === task.id ? { ...t, enabled: nextEnabled } : t));
    await persistTasks(nextTasks, `${nextEnabled ? "已启用" : "已停用"}：${task.name}`, task.id);
  }

  async function confirmRemove() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const nextTasks = tasks.filter((t) => t.id !== target.id);
    const ok = await persistTasks(nextTasks, `已删除任务：${target.name}`, target.id);
    setDeleteTarget(null);
    if (ok && editingId === target.id) {
      setEditingId(null);
      setDraft(null);
    }
  }

  async function runSingle(task: TimingTask) {
    setBusyId(`run:${task.id}`);
    try {
      const res = await fetch("/api/cron", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, force: true }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "执行失败");
      const detail =
        Array.isArray(data.results) && data.results[0]
          ? `${data.results[0].name}：${data.results[0].msg}`
          : data.msg || "执行完成";
      const ok = !Array.isArray(data.results) || data.results.every((r: { ok?: boolean }) => r.ok !== false);
      if (ok) toast.success(detail);
      else toast.error(detail);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "执行失败");
    } finally {
      setBusyId(null);
    }
  }

  function toggleWeekday(day: number) {
    if (!draft) return;
    const exists = draft.weekdays.includes(day);
    const next = exists ? draft.weekdays.filter((d) => d !== day) : [...draft.weekdays, day];
    if (next.length === 0) return;
    setDraft({ ...draft, weekdays: normalizeWeekdays(next) });
  }

  function handleSourceChange(value: string) {
    if (!draft) return;
    const realVal = value === CUSTOM_SOURCE ? "" : value;
    const matched = sources.find((s) => String(s.id) === realVal);
    setDraft({
      ...draft,
      collect: {
        ...draft.collect,
        sourceId: realVal,
        api: matched ? matched.url : draft.collect.api,
        format: matched ? matched.format : draft.collect.format,
      },
    });
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              <TableHead>动作</TableHead>
              <TableHead>计划</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>上次运行</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  暂无定时任务，请在下方快速添加
                </TableCell>
              </TableRow>
            ) : (
              tasks.map((t) => {
                const isEditing = editingId === t.id && draft !== null;
                const isBusy = busyId === t.id || busyId === `run:${t.id}`;
                return (
                  <Fragment key={t.id}>
                    <TableRow>
                      <TableCell className="font-medium">{t.name}</TableCell>
                      <TableCell className="text-muted-foreground">
                        <Badge variant="outline">{ACTION_LABELS[t.action] || t.action}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{timingScheduleLabel(t)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={Boolean(t.enabled)}
                            disabled={isBusy}
                            onCheckedChange={() => toggleEnabled(t)}
                            aria-label={`切换 ${t.name} 启用状态`}
                          />
                          <Badge variant={t.enabled ? "default" : "secondary"}>
                            {t.enabled ? "启用" : "停用"}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {t.lastRun ? fmtTime(t.lastRun, true) : "-"}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant={isEditing ? "secondary" : "outline"}
                            size="sm"
                            disabled={isBusy}
                            onClick={() => startEdit(t)}
                          >
                            <Pencil className="size-3.5" />
                            {isEditing ? "收起" : "编辑"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => runSingle(t)}
                          >
                            <Play className="size-3.5" />
                            {busyId === `run:${t.id}` ? "执行中…" : "运行"}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(t)}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                            删除
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                    {isEditing && draft ? (
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableCell colSpan={6} className="p-4 whitespace-normal">
                          <div className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                              <div className="space-y-1.5">
                                <Label>任务名称</Label>
                                <Input
                                  value={draft.name}
                                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                                />
                              </div>

                              <div className="space-y-1.5">
                                <Label>任务动作</Label>
                                <Select
                                  value={draft.action}
                                  onValueChange={(v) =>
                                    setDraft({ ...draft, action: v as TimingTask["action"] })
                                  }
                                >
                                  <SelectTrigger className="w-full">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="collect">collect（采集影片）</SelectItem>
                                    <SelectItem value="revalidate">revalidate（刷新缓存）</SelectItem>
                                    <SelectItem value="resetHits">resetHits（清零日/周/月点击）</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-1.5">
                                <Label>执行频率</Label>
                                <Select
                                  value={draft.schedule}
                                  onValueChange={(v) => {
                                    const nextSchedule = v as DraftState["schedule"];
                                    setDraft({
                                      ...draft,
                                      schedule: nextSchedule,
                                      weekdays:
                                        nextSchedule === "weekly" && draft.weekdays.length === 0
                                          ? [1]
                                          : draft.weekdays,
                                    });
                                  }}
                                >
                                  <SelectTrigger className="w-full">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="daily">每天（daily）</SelectItem>
                                    <SelectItem value="weekly">每周（weekly）</SelectItem>
                                    <SelectItem value="interval">按分钟间隔（interval）</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              {draft.schedule === "interval" ? (
                                <div className="space-y-1.5">
                                  <Label>间隔分钟数</Label>
                                  <Input
                                    type="number"
                                    min={1}
                                    value={draft.intervalMinutes}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        intervalMinutes: Math.max(1, Number(e.target.value) || 1),
                                      })
                                    }
                                  />
                                </div>
                              ) : (
                                <div className="space-y-1.5">
                                  <Label>执行时间</Label>
                                  <Input
                                    type="time"
                                    value={draft.time}
                                    onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                                  />
                                </div>
                              )}
                            </div>

                            {draft.schedule === "weekly" ? (
                              <div className="space-y-2">
                                <Label>执行星期（可多选）</Label>
                                <div className="flex flex-wrap gap-2">
                                  {WEEKDAY_LABELS.map((label, idx) => {
                                    const active = draft.weekdays.includes(idx);
                                    return (
                                      <Button
                                        key={label}
                                        type="button"
                                        size="sm"
                                        variant={active ? "default" : "outline"}
                                        onClick={() => toggleWeekday(idx)}
                                      >
                                        {label}
                                      </Button>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : null}

                            {draft.action === "collect" ? (
                              <>
                                <Separator />
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                                  <div className="space-y-1.5">
                                    <Label>采集源</Label>
                                    <Select
                                      value={draft.collect.sourceId || CUSTOM_SOURCE}
                                      onValueChange={handleSourceChange}
                                    >
                                      <SelectTrigger className="w-full">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value={CUSTOM_SOURCE}>自定义接口</SelectItem>
                                        {sources.map((s) => (
                                          <SelectItem key={s.id} value={String(s.id)}>
                                            {s.name}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <div className="space-y-1.5 xl:col-span-2">
                                    <Label>资源站接口 URL</Label>
                                    <Input
                                      value={draft.collect.api}
                                      onChange={(e) =>
                                        setDraft({
                                          ...draft,
                                          collect: { ...draft.collect, api: e.target.value },
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="space-y-1.5">
                                    <Label>接口格式</Label>
                                    <Select
                                      value={draft.collect.format}
                                      onValueChange={(v) =>
                                        setDraft({
                                          ...draft,
                                          collect: {
                                            ...draft.collect,
                                            format: v as CollectParams["format"],
                                          },
                                        })
                                      }
                                    >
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

                                  <div className="space-y-1.5">
                                    <Label>页数上限（1~100）</Label>
                                    <Input
                                      type="number"
                                      min={1}
                                      max={100}
                                      value={draft.collect.pages}
                                      onChange={(e) =>
                                        setDraft({
                                          ...draft,
                                          collect: {
                                            ...draft.collect,
                                            pages: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                                          },
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="space-y-1.5">
                                    <Label>采集小时数（留空：每天24/每周168）</Label>
                                    <Input
                                      type="number"
                                      min={1}
                                      max={720}
                                      placeholder={
                                        draft.schedule === "daily"
                                          ? "默认 24"
                                          : draft.schedule === "weekly"
                                            ? "默认 168"
                                            : "不限"
                                      }
                                      value={draft.collect.hours}
                                      onChange={(e) =>
                                        setDraft({
                                          ...draft,
                                          collect: { ...draft.collect, hours: e.target.value },
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="space-y-1.5">
                                    <Label>指定远端分类 ID（可选）</Label>
                                    <Input
                                      type="number"
                                      min={1}
                                      placeholder="留空采集全部分类"
                                      value={draft.collect.typeId}
                                      onChange={(e) =>
                                        setDraft({
                                          ...draft,
                                          collect: { ...draft.collect, typeId: e.target.value },
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="flex items-end pb-2">
                                    <div className="flex items-center gap-2">
                                      <Checkbox
                                        id={`mark-level-${t.id}`}
                                        checked={draft.collect.markLevel}
                                        onCheckedChange={(checked) =>
                                          setDraft({
                                            ...draft,
                                            collect: { ...draft.collect, markLevel: Boolean(checked) },
                                          })
                                        }
                                      />
                                      <Label htmlFor={`mark-level-${t.id}`} className="font-normal">
                                        前 12 部设为推荐位（level=9）
                                      </Label>
                                    </div>
                                  </div>
                                </div>
                              </>
                            ) : null}

                            <Separator />
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <Checkbox
                                  id={`enabled-${t.id}`}
                                  checked={Boolean(draft.enabled)}
                                  onCheckedChange={(checked) =>
                                    setDraft({ ...draft, enabled: checked ? 1 : 0 })
                                  }
                                />
                                <Label htmlFor={`enabled-${t.id}`} className="font-normal">
                                  启用此定时任务
                                </Label>
                              </div>

                              <div className="flex items-center gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setEditingId(null);
                                    setDraft(null);
                                  }}
                                >
                                  <X className="size-3.5" />
                                  取消
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={busyId === t.id}
                                  onClick={saveEdit}
                                >
                                  <Check className="size-3.5" />
                                  {busyId === t.id ? "保存中…" : "保存修改"}
                                </Button>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="删除定时任务"
        desc={`确定要删除定时任务「${deleteTarget?.name ?? ""}」吗？删除后无法恢复。`}
        confirmText="删除"
        destructive
        isLoading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        handleConfirm={confirmRemove}
      />
    </div>
  );
}
