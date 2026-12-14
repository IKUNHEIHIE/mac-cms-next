import { prisma } from "@/lib/db";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";
export const metadata = { title: "数据统计" };

export default async function StatsPage() {
  const now = Math.floor(Date.now() / 1000);
  const days = Array.from({ length: 14 }, (_, i) => now - (13 - i) * 86400);
  const start = days[0];
  const [vods, users, totalVod, totalUser, totalComment, totalCollect] = await Promise.all([
    prisma.vod.findMany({ where: { vodTime: { gte: start } }, select: { vodTime: true } }),
    prisma.user.findMany({ where: { userRegTime: { gte: start } }, select: { userRegTime: true } }),
    prisma.vod.count(),
    prisma.user.count(),
    prisma.comment.count(),
    prisma.collect.count(),
  ]);
  const bucket = (times: number[]) => {
    const arr = new Array(14).fill(0);
    for (const t of times) {
      const idx = Math.floor((t - start) / 86400);
      if (idx >= 0 && idx < 14) arr[idx]++;
    }
    return arr;
  };
  const vd = bucket(vods.map((v) => v.vodTime));
  const ud = bucket(users.map((u) => u.userRegTime));
  const max = Math.max(1, ...vd, ...ud);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">数据统计</h1>
        <p className="text-sm text-muted-foreground">最近 14 天新增影片与注册会员趋势</p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          { label: "影片总数", value: totalVod },
          { label: "会员总数", value: totalUser },
          { label: "评论总数", value: totalComment },
          { label: "采集节点", value: totalCollect },
        ].map((s) => (
          <Card key={s.label} className="gap-1 py-5">
            <CardHeader className="pb-1">
              <CardDescription>{s.label}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold tabular-nums">{s.value.toLocaleString()}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>最近 14 天新增影片 / 会员</CardTitle>
          <CardDescription>悬停柱状条可查看单日精确新增数量</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex h-64 items-end gap-2">
            {vd.map((v, i) => (
              <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1.5">
                <div className="flex w-full items-end justify-center gap-1" style={{ height: 200 }}>
                  <div
                    className="w-1/2 rounded-t bg-primary transition-all"
                    style={{ height: `${(v / max) * 100}%`, minHeight: v > 0 ? 3 : 0 }}
                    title={`影片 ${v}`}
                  />
                  <div
                    className="w-1/2 rounded-t bg-chart-2 transition-all"
                    style={{ height: `${(ud[i] / max) * 100}%`, minHeight: ud[i] > 0 ? 3 : 0 }}
                    title={`会员 ${ud[i]}`}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  {new Date(days[i] * 1000).toLocaleDateString("zh-CN", {
                    month: "2-digit",
                    day: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <i className="inline-block size-2.5 rounded bg-primary" />
              新增影片
            </span>
            <span className="flex items-center gap-2">
              <i className="inline-block size-2.5 rounded bg-chart-2" />
              新增会员
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
