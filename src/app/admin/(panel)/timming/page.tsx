import { getExtra } from "@/lib/extraSettings";
import { prisma } from "@/lib/db";
import JsonEditorForm from "@/components/admin/JsonEditorForm";
import CronRunButton from "@/components/admin/CronRunButton";
import TimingQuickAdd from "@/components/admin/TimingQuickAdd";
import TimingTaskTable from "@/components/admin/TimingTaskTable";
import { LZ_API } from "@/lib/collect";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const dynamic = "force-dynamic";
export const metadata = { title: "定时任务" };

export default async function TimmingPage() {
  const [extra, collectSources] = await Promise.all([
    getExtra(),
    prisma.collect.findMany({
      orderBy: { collectId: "asc" },
      select: { collectId: true, collectName: true, collectUrl: true, collectType: true },
    }),
  ]);
  const sources = collectSources.map((s) => ({
    id: s.collectId,
    name: s.collectName,
    url: s.collectUrl,
    format: (s.collectType === 1 ? "xml" : s.collectType === 2 ? "json" : "auto") as "auto" | "json" | "xml",
  }));
  const tasksKey = JSON.stringify(extra.timming);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">定时任务</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          服务内置每分钟自动检查执行到期任务，也可由外部 Cron 调用 <code>POST /api/cron</code>（请求头 <code>x-cron-secret</code> 或管理员登录态）；支持对单个任务直接编辑、启停、试跑或删除。
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>任务列表</CardTitle>
          <CardDescription>点击「编辑」可修改单个任务的频率、时间、采集源与参数。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <TimingTaskTable tasks={extra.timming} sources={sources} defaultApi={LZ_API} />
          <Separator />
          <CronRunButton />
        </CardContent>
      </Card>

      <TimingQuickAdd tasks={extra.timming} defaultApi={LZ_API} sources={sources} />

      <Card>
        <CardHeader>
          <CardTitle>批量编辑（JSON 高级模式）</CardTitle>
          <CardDescription>适合批量导入导出或一次性修改全部定时任务配置。</CardDescription>
        </CardHeader>
        <CardContent>
          <JsonEditorForm
            key={tasksKey}
            field="timming"
            initial={extra.timming}
            rows={16}
            submitText="保存任务"
            help={`action 支持 collect（采集）、revalidate（刷新缓存）、resetHits（清零日/周/月点击）。定时字段：schedule 为 interval/daily/weekly；daily/weekly 使用 time（HH:mm）和 weekdays（0=周日…6=周六）；collect 的 params 支持 {"api":"...","pages":30,"typeId":6,"hours":24,"markLevel":true}，未填 hours 时每天任务自动 24、每周任务自动 168。`}
          />
        </CardContent>
      </Card>
    </div>
  );
}
