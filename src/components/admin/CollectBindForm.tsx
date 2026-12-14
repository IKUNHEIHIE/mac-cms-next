"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RefreshCw, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAdminContext } from "@/context/admin-path-provider";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type LocalType = { typeId: number; typeName: string; typePid: number; typeMid: number };
type RemoteType = { type_id: number; type_pid: number; type_name: string };

const UNBOUND_VALUE = "__unbound__";

export default function CollectBindForm({
  initialApi,
  localTypes,
  lockApi = false,
  autoLoad = false,
  format = "auto",
}: {
  initialApi: string;
  localTypes: LocalType[];
  lockApi?: boolean;
  autoLoad?: boolean;
  format?: "auto" | "json" | "xml";
}) {
  const { href } = useAdminContext();
  const [api, setApi] = useState(initialApi);
  const [remoteTypes, setRemoteTypes] = useState<RemoteType[]>([]);
  const [bindings, setBindings] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState("");

  const localOptions = useMemo(() => {
    const parents = localTypes.filter((t) => t.typePid === 0).sort((a, b) => a.typeId - b.typeId);
    const out: { id: number; label: string }[] = [];
    for (const p of parents) {
      out.push({ id: p.typeId, label: p.typeName });
      for (const c of localTypes.filter((t) => t.typePid === p.typeId)) {
        out.push({ id: c.typeId, label: `└ ${c.typeName}` });
      }
    }
    return out;
  }, [localTypes]);

  const remoteParents = useMemo(() => remoteTypes.filter((t) => !t.type_pid), [remoteTypes]);
  const remoteChildren = useMemo(
    () =>
      remoteTypes
        .filter((t) => t.type_pid)
        .reduce<Record<number, RemoteType[]>>((acc, t) => {
          (acc[t.type_pid] ||= []).push(t);
          return acc;
        }, {}),
    [remoteTypes],
  );

  async function load() {
    setBusy("load");
    try {
      const res = await fetch(
        `/api/admin/collect/bind?api=${encodeURIComponent(api)}&format=${format}`,
        { cache: "no-store" },
      );
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "加载失败");
      setRemoteTypes(data.remoteTypes || []);
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(data.bindings || {})) next[String(k)] = String(v);
      setBindings(next);
      setLoaded(true);
      toast.success(`已加载 ${data.remoteTypes?.length || 0} 个资源站分类`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "加载失败");
    } finally {
      setBusy("");
    }
  }

  useEffect(() => {
    if (autoLoad && initialApi) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function autoMatch() {
    setBusy("auto");
    try {
      const res = await fetch("/api/admin/collect/bind/auto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api, format }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "智能绑定失败");
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(data.bindings || {})) next[String(k)] = String(v);
      setBindings(next);
      toast.success(data.msg || "智能绑定完成");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "智能绑定失败");
    } finally {
      setBusy("");
    }
  }

  async function save() {
    setBusy("save");
    try {
      const res = await fetch("/api/admin/collect/bind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api, bindings }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      toast.success(data.msg || "保存成功");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "保存失败");
    } finally {
      setBusy("");
    }
  }

  function row(r: RemoteType, child = false) {
    const value = bindings[String(r.type_id)] || "";
    return (
      <TableRow key={r.type_id}>
        <TableCell className="text-muted-foreground">{r.type_id}</TableCell>
        <TableCell className={child ? "pl-8" : "font-medium"}>
          {child ? `└ ${r.type_name}` : r.type_name}
        </TableCell>
        <TableCell>
          <Select
            value={value || UNBOUND_VALUE}
            onValueChange={(v) =>
              setBindings({
                ...bindings,
                [String(r.type_id)]: v === UNBOUND_VALUE ? "" : v,
              })
            }
          >
            <SelectTrigger className="w-[260px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNBOUND_VALUE}>沿用原分类 ID{r.type_id}</SelectItem>
              {localOptions.map((o) => (
                <SelectItem key={o.id} value={String(o.id)}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </TableCell>
        <TableCell className="text-right">
          {value ? (
            <Badge variant="default">已绑定</Badge>
          ) : (
            <Badge variant="secondary">未绑定</Badge>
          )}
        </TableCell>
      </TableRow>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>资源站接口</CardTitle>
          <CardDescription>
            绑定关系按接口地址全局保存，同一接口的所有采集节点共用；未绑定时沿用资源站原分类 ID。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label>资源站接口地址</Label>
          <div className="flex flex-wrap gap-2">
            {lockApi ? (
              <div className="flex h-9 min-w-[280px] flex-1 items-center rounded-md border bg-muted/40 px-3 font-mono text-xs text-muted-foreground">
                {api}
              </div>
            ) : (
              <Input
                value={api}
                onChange={(e) => setApi(e.target.value)}
                className="min-w-[280px] flex-1"
              />
            )}
            <Button type="button" onClick={load} disabled={Boolean(busy)}>
              <RefreshCw className="size-4" />
              {busy === "load" ? "加载中…" : "刷新分类"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {loaded ? (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>资源站分类 → CMS 分类</CardTitle>
              <CardDescription>共加载 {remoteTypes.length} 个远端分类</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={autoMatch} disabled={Boolean(busy)}>
                <Sparkles className="size-4" />
                {busy === "auto" ? "智能匹配中…" : "一键智能绑定"}
              </Button>
              <Button type="button" size="sm" onClick={save} disabled={Boolean(busy)}>
                <Save className="size-4" />
                {busy === "save" ? "保存中…" : "保存绑定"}
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={href("/collect")}>去采集</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="max-h-[560px] overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>资源站 ID</TableHead>
                    <TableHead>资源站分类</TableHead>
                    <TableHead>绑定到 CMS 分类</TableHead>
                    <TableHead className="text-right">状态</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {remoteParents.map((p) => (
                    <Fragment key={p.type_id}>
                      {row(p)}
                      {(remoteChildren[p.type_id] || []).map((c) => row(c, true))}
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
