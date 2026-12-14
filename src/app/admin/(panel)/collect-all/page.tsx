import Link from "next/link";
import { redirect } from "next/navigation";
import { open } from "node:fs/promises";
import path from "node:path";
import { ArrowLeft, Info } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCollectState, isPidAlive } from "@/lib/collectRunner";
import AutoRefresh from "@/components/admin/AutoRefresh";
import CollectControls from "@/components/admin/CollectControls";
import { fmtTime } from "@/lib/maccms";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";
export const metadata = { title: "全量采集" };

const STATUS: Record<string, string> = {
  running: "采集中",
  paused: "已暂停",
  done: "已完成",
  "done-with-errors": "已完成（有失败页）",
  idle: "未开始",
};

async function tailLog(lines = 12, fileName = "collect-all.log") {
  try {
    const file = path.join(process.cwd(), "_logs", fileName);
    const fh = await open(file, "r");
    const stat = await fh.stat();
    const start = Math.max(0, stat.size - 12000);
    const buf = Buffer.alloc(stat.size - start);
    await fh.read(buf, 0, buf.length, start);
    await fh.close();
    return buf.toString("utf8").trim().split(/\r?\n/).slice(-lines).join("\n");
  } catch {
    return "";
  }
}

export default async function CollectAllPage({
  searchParams,
}: {
  searchParams: Promise<{ nodeId?: string }>;
}) {
  const sp = await searchParams;
  const nodeId = Number(sp.nodeId) || undefined;
  const [stateRaw, vodCount, typeCount, logTail, node, collectNodes, nodeStateRows] = await Promise.all([
    getCollectState(nodeId),
    prisma.vod.count(),
    prisma.type.count(),
    tailLog(12, nodeId ? `collect-all-node-${nodeId}.log` : "collect-all.log"),
    nodeId ? prisma.collect.findUnique({ where: { collectId: nodeId } }) : null,
    prisma.collect.findMany({ orderBy: { collectId: "asc" }, select: { collectId: true, collectName: true } }),
    prisma.setting.findMany({
      where: { key: { startsWith: "collect_all_state_node_" } },
      select: { key: true, value: true },
    }),
  ]);
  const activeNodes = nodeStateRows
    .map((row) => {
      const id = Number(row.key.slice("collect_all_state_node_".length));
      try {
        const st = JSON.parse(row.value) as { status?: string; pid?: number; pagesDone?: number; pagecount?: number };
        if (!(st.status === "running" || st.status === "paused" || isPidAlive(st.pid))) return null;
        const info = collectNodes.find((item) => item.collectId === id);
        return { id, name: info?.collectName || `节点#${id}`, done: st.pagesDone || 0, pages: st.pagecount || 0 };
      } catch {
        return null;
      }
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  if (!nodeId && activeNodes.length === 1) redirect(`/admin/collect-all?nodeId=${activeNodes[0].id}`);
  const state = stateRaw || {};
  const running = isPidAlive(state.pid);
  const status = running ? "running" : state.status === "running" ? "paused" : state.status || "idle";
  const pagecount = state.pagecount || 8234;
  const pagesDone = state.pagesDone || 0;
  const pct = Math.min(100, (pagesDone / Math.max(1, pagecount)) * 100);
  const interval = state.rate?.interval || 1500;
  const remaining = Math.max(0, pagecount - pagesDone);
  const etaMin = Math.ceil((remaining * interval) / 60000);

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={5} />

      {activeNodes.length > 1 ? (
        <Alert>
          <Info className="size-4" />
          <AlertTitle>正在采集中的节点</AlertTitle>
          <AlertDescription className="mt-1 flex flex-wrap gap-2">
            {activeNodes.map((item) => (
              <Button key={item.id} variant="outline" size="sm" asChild>
                <Link href={`/admin/collect-all?nodeId=${item.id}`}>
                  {item.name}（{item.done}/{item.pages} 页）
                </Link>
              </Button>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {node?.collectName || "量子资源站"} · 全量采集
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            数据源 {node?.collectUrl || "lzizy.net"}，按页抓取（每页 20 条），单线程自适应限速并断点续采。当前影片 {vodCount.toLocaleString()} 部 / 分类 {typeCount} 个。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={!nodeId ? "default" : "outline"} size="sm" asChild>
            <Link href="/admin/collect-all">量子资源</Link>
          </Button>
          {collectNodes
            .filter((item) => item.collectId !== 1)
            .map((item) => (
              <Button
                key={item.collectId}
                variant={nodeId === item.collectId ? "default" : "outline"}
                size="sm"
                asChild
              >
                <Link href={`/admin/collect-all?nodeId=${item.collectId}`}>{item.collectName}</Link>
              </Button>
            ))}
          <Button variant="ghost" size="sm" asChild>
            <Link href={nodeId ? "/admin/manage/collect" : "/admin/collect"}>
              <ArrowLeft className="size-4" />
              {nodeId ? "返回采集节点" : "返回添加采集节点"}
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="flex items-center gap-2">
            <CardTitle>任务进度</CardTitle>
            <Badge variant={status === "running" || status === "done" ? "default" : "secondary"}>
              {STATUS[status] || status}
            </Badge>
          </div>
          <CardDescription>
            {state.updatedAt ? `最后更新 ${fmtTime(state.updatedAt, true)} · 每 5 秒自动刷新` : "尚无任务记录"}
            {running && state.pid ? ` · PID ${state.pid}` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CollectControls running={running} status={state.status || ""} pid={state.pid} nodeId={nodeId} />

          <div className="space-y-2">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
              <span>
                {pagesDone} / {pagecount} 页（{pct.toFixed(1)}%）· 预计剩余约 {etaMin} 分钟
              </span>
              <span>当前间隔 {interval} ms</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xl font-bold">{(state.total || 164672).toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">资源站总条数</p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xl font-bold">{(state.imported || 0).toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">本次入库</p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xl font-bold">{(state.skipped || 0).toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">重复跳过</p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xl font-bold">{state.failedPages?.length || 0}</p>
              <p className="text-xs text-muted-foreground">失败页</p>
            </div>
          </div>

          {state.lastError ? (
            <Alert variant="destructive">
              <AlertDescription>最近错误：{state.lastError}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>采集日志</CardTitle>
          <CardDescription>最近 12 行</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="max-h-64 overflow-auto rounded-md border bg-muted/50 p-4 font-mono text-xs leading-6 text-foreground">
            {logTail || "暂无日志"}
          </pre>
        </CardContent>
      </Card>

      <Alert>
        <Info className="size-4" />
        <AlertTitle>说明</AlertTitle>
        <AlertDescription>
          Web UI 可直接继续、暂停或重新采集；被限流时会自动冷却 60 秒并增大间隔，
          进度与进程 PID 写入 <code>mac_setting.collect_all_state</code>。命令行仍可使用：
          <code className="mx-1">npx tsx scripts/collect-all.ts</code>。
        </AlertDescription>
      </Alert>
    </div>
  );
}
