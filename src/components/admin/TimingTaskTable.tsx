"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import type { TimingTask } from "@/lib/extraSettings";
import { fmtTime } from "@/lib/maccms";
import { WEEKDAY_LABELS, normalizeWeekdays, timingScheduleLabel } from "@/lib/timing";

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
    weekdays: schedule === "weekly" ? (normalizeWeekdays(task.weekdays).length ? normalizeWeekdays(task.weekdays) : [1]) : normalizeWeekdays(task.weekdays),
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
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function persistTasks(nextTasks: TimingTask[], successText: string, markerId: string) {
    setBusyId(markerId);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/extra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timming: nextTasks }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      setNotice({ ok: true, text: successText });
      router.refresh();
      return true;
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : "保存失败" });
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
    setNotice(null);
    setEditingId(task.id);
    setDraft(toDraft(task, sources, defaultApi));
  }

  async function saveEdit() {
    if (!draft || !editingId) return;
    if (draft.action === "collect" && !draft.collect.api.trim()) {
      setNotice({ ok: false, text: "请填写资源站接口地址" });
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

  async function removeTask(task: TimingTask) {
    if (!window.confirm(`确定要删除定时任务「${task.name}」吗？`)) return;
    const nextTasks = tasks.filter((t) => t.id !== task.id);
    const ok = await persistTasks(nextTasks, `已删除任务：${task.name}`, task.id);
    if (ok && editingId === task.id) {
      setEditingId(null);
      setDraft(null);
    }
  }

  async function runSingle(task: TimingTask) {
    setBusyId(`run:${task.id}`);
    setNotice(null);
    try {
      const res = await fetch("/api/cron", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, force: true }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "执行失败");
      const detail = Array.isArray(data.results) && data.results[0]
        ? `${data.results[0].name}：${data.results[0].msg}`
        : data.msg || "执行完成";
      const ok = !Array.isArray(data.results) || data.results.every((r: { ok?: boolean }) => r.ok !== false);
      setNotice({ ok, text: detail });
      router.refresh();
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : "执行失败" });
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
    const matched = sources.find((s) => String(s.id) === value);
    setDraft({
      ...draft,
      collect: {
        ...draft.collect,
        sourceId: value,
        api: matched ? matched.url : draft.collect.api,
        format: matched ? matched.format : draft.collect.format,
      },
    });
  }

  return (
    <div className="space-y-3">
      {notice ? (
        <div
          className={`rounded-lg border px-3.5 py-2 text-sm ${
            notice.ok
              ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900/40 dark:bg-green-950/30 dark:text-green-300"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-text-tertiary">
            <tr>
              <th className="py-2 pr-3">名称</th>
              <th className="py-2 pr-3">动作</th>
              <th className="py-2 pr-3">计划</th>
              <th className="py-2 pr-3">状态</th>
              <th className="py-2 pr-3">上次运行</th>
              <th className="py-2 text-right">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-card-border">
            {tasks.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-text-tertiary">
                  暂无定时任务，请在下方快速添加
                </td>
              </tr>
            ) : (
              tasks.map((t) => {
                const isEditing = editingId === t.id && draft !== null;
                const isBusy = busyId === t.id || busyId === `run:${t.id}`;
                return (
                  <Fragment key={t.id}>
                    <tr className="align-middle">
                      <td className="py-2.5 pr-3 font-medium text-text-secondary">{t.name}</td>
                      <td className="py-2.5 pr-3 text-text-tertiary">
                        {ACTION_LABELS[t.action] || t.action}
                      </td>
                      <td className="py-2.5 pr-3 text-text-tertiary">{timingScheduleLabel(t)}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            t.enabled
                              ? "bg-green-500/15 text-green-600 dark:text-green-400"
                              : "bg-gray-500/15 text-text-tertiary"
                          }`}
                        >
                          {t.enabled ? "启用" : "停用"}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-text-tertiary">
                        {t.lastRun ? fmtTime(t.lastRun, true) : "-"}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEdit(t)}
                            className="rounded-lg border border-card-border px-2.5 py-1 text-xs font-medium text-text-secondary hover:border-primary-500 hover:text-primary-500 disabled:opacity-50"
                          >
                            {isEditing ? "收起" : "编辑"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => toggleEnabled(t)}
                            className="rounded-lg border border-card-border px-2.5 py-1 text-xs text-text-secondary hover:border-primary-500 hover:text-primary-500 disabled:opacity-50"
                          >
                            {t.enabled ? "停用" : "启用"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => runSingle(t)}
                            className="rounded-lg border border-card-border px-2.5 py-1 text-xs text-primary-500 hover:border-primary-500 disabled:opacity-50"
                          >
                            {busyId === `run:${t.id}` ? "执行中…" : "立即运行"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => removeTask(t)}
                            className="rounded-lg border border-card-border px-2.5 py-1 text-xs text-red-500 hover:border-red-500 disabled:opacity-50"
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isEditing && draft ? (
                      <tr>
                        <td colSpan={6} className="bg-background-gray-primary/60 p-4">
                          <div className="space-y-4">
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                              <label className="text-xs text-text-secondary">
                                <span className="mb-1 block">任务名称</span>
                                <input
                                  value={draft.name}
                                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                                  className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                />
                              </label>

                              <label className="text-xs text-text-secondary">
                                <span className="mb-1 block">任务动作</span>
                                <select
                                  value={draft.action}
                                  onChange={(e) =>
                                    setDraft({ ...draft, action: e.target.value as TimingTask["action"] })
                                  }
                                  className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                >
                                  <option value="collect">collect（采集影片）</option>
                                  <option value="revalidate">revalidate（刷新缓存）</option>
                                  <option value="resetHits">resetHits（清零日/周/月点击）</option>
                                </select>
                              </label>

                              <label className="text-xs text-text-secondary">
                                <span className="mb-1 block">执行频率</span>
                                <select
                                  value={draft.schedule}
                                  onChange={(e) => {
                                    const nextSchedule = e.target.value as DraftState["schedule"];
                                    setDraft({
                                      ...draft,
                                      schedule: nextSchedule,
                                      weekdays:
                                        nextSchedule === "weekly" && draft.weekdays.length === 0
                                          ? [1]
                                          : draft.weekdays,
                                    });
                                  }}
                                  className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                >
                                  <option value="daily">每天（daily）</option>
                                  <option value="weekly">每周（weekly）</option>
                                  <option value="interval">按分钟间隔（interval）</option>
                                </select>
                              </label>

                              {draft.schedule === "interval" ? (
                                <label className="text-xs text-text-secondary">
                                  <span className="mb-1 block">间隔分钟数</span>
                                  <input
                                    type="number"
                                    min={1}
                                    value={draft.intervalMinutes}
                                    onChange={(e) =>
                                      setDraft({ ...draft, intervalMinutes: Math.max(1, Number(e.target.value) || 1) })
                                    }
                                    className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                  />
                                </label>
                              ) : (
                                <label className="text-xs text-text-secondary">
                                  <span className="mb-1 block">执行时间</span>
                                  <input
                                    type="time"
                                    value={draft.time}
                                    onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                                    className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                  />
                                </label>
                              )}
                            </div>

                            {draft.schedule === "weekly" ? (
                              <div className="space-y-1.5">
                                <span className="block text-xs text-text-secondary">执行星期（可多选）</span>
                                <div className="flex flex-wrap gap-2">
                                  {WEEKDAY_LABELS.map((label, idx) => {
                                    const active = draft.weekdays.includes(idx);
                                    return (
                                      <button
                                        key={label}
                                        type="button"
                                        onClick={() => toggleWeekday(idx)}
                                        className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
                                          active
                                            ? "border-primary-500 bg-primary-500 text-white"
                                            : "border-card-border bg-card-surface-area text-text-secondary hover:border-primary-500"
                                        }`}
                                      >
                                        {label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : null}

                            {draft.action === "collect" ? (
                              <div className="grid grid-cols-1 gap-3 border-t border-card-border pt-3 md:grid-cols-2 xl:grid-cols-4">
                                <label className="text-xs text-text-secondary">
                                  <span className="mb-1 block">采集源</span>
                                  <select
                                    value={draft.collect.sourceId}
                                    onChange={(e) => handleSourceChange(e.target.value)}
                                    className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                  >
                                    <option value="">自定义接口</option>
                                    {sources.map((s) => (
                                      <option key={s.id} value={String(s.id)}>
                                        {s.name}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <label className="text-xs text-text-secondary xl:col-span-2">
                                  <span className="mb-1 block">资源站接口 URL</span>
                                  <input
                                    value={draft.collect.api}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        collect: { ...draft.collect, api: e.target.value },
                                      })
                                    }
                                    className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                  />
                                </label>

                                <label className="text-xs text-text-secondary">
                                  <span className="mb-1 block">接口格式</span>
                                  <select
                                    value={draft.collect.format}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        collect: {
                                          ...draft.collect,
                                          format: e.target.value as CollectParams["format"],
                                        },
                                      })
                                    }
                                    className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                  >
                                    <option value="auto">自动</option>
                                    <option value="json">JSON</option>
                                    <option value="xml">XML</option>
                                  </select>
                                </label>

                                <label className="text-xs text-text-secondary">
                                  <span className="mb-1 block">页数上限（1~100）</span>
                                  <input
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
                                    className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                  />
                                </label>

                                <label className="text-xs text-text-secondary">
                                  <span className="mb-1 block">采集小时数（留空：每天24/每周168）</span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={720}
                                    placeholder={draft.schedule === "daily" ? "默认 24" : draft.schedule === "weekly" ? "默认 168" : "不限"}
                                    value={draft.collect.hours}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        collect: { ...draft.collect, hours: e.target.value },
                                      })
                                    }
                                    className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                  />
                                </label>

                                <label className="text-xs text-text-secondary">
                                  <span className="mb-1 block">指定远端分类 ID（可选）</span>
                                  <input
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
                                    className="h-9 w-full rounded-lg border border-card-border bg-card-surface-area px-3 text-sm text-text-primary"
                                  />
                                </label>

                                <label className="flex items-center gap-2 pt-5 text-xs text-text-secondary">
                                  <input
                                    type="checkbox"
                                    checked={draft.collect.markLevel}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        collect: { ...draft.collect, markLevel: e.target.checked },
                                      })
                                    }
                                    className="h-4 w-4 rounded border-card-border"
                                  />
                                  <span>前 12 部自动设为推荐位（level=9）</span>
                                </label>
                              </div>
                            ) : null}

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-card-border pt-3">
                              <label className="flex items-center gap-2 text-xs text-text-secondary">
                                <input
                                  type="checkbox"
                                  checked={Boolean(draft.enabled)}
                                  onChange={(e) => setDraft({ ...draft, enabled: e.target.checked ? 1 : 0 })}
                                  className="h-4 w-4 rounded border-card-border"
                                />
                                <span>启用此定时任务</span>
                              </label>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(null);
                                    setDraft(null);
                                  }}
                                  className="h-9 rounded-lg border border-card-border px-4 text-xs font-medium text-text-secondary hover:bg-card-surface-area"
                                >
                                  取消
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === t.id}
                                  onClick={saveEdit}
                                  className="h-9 rounded-lg bg-primary-500 px-5 text-xs font-semibold text-white disabled:opacity-60"
                                >
                                  {busyId === t.id ? "保存中…" : "保存修改"}
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
