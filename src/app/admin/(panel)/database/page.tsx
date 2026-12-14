import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import { prisma } from "@/lib/db";
import ImportForm from "@/components/admin/ImportForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";
export const metadata = { title: "数据库" };

const TABLES: { label: string; model: string }[] = [
  { label: "影片", model: "vod" },
  { label: "分类", model: "type" },
  { label: "文章", model: "art" },
  { label: "专题", model: "topic" },
  { label: "演员", model: "actor" },
  { label: "角色", model: "role" },
  { label: "漫画", model: "manga" },
  { label: "网址", model: "website" },
  { label: "会员", model: "user" },
  { label: "会员组", model: "group" },
  { label: "评论", model: "comment" },
  { label: "留言", model: "gbook" },
  { label: "友情链接", model: "link" },
  { label: "采集节点", model: "collect" },
  { label: "管理员", model: "admin" },
  { label: "附件", model: "annex" },
  { label: "访问日志", model: "visit" },
  { label: "播放日志", model: "ulog" },
];

export default async function DatabasePage() {
  const counts = await Promise.all(
    TABLES.map(async (t) => {
      const db = (prisma as unknown as Record<string, { count: () => Promise<number> }>)[t.model];
      return { ...t, count: await db.count() };
    }),
  );
  const version = await prisma.$queryRaw<{ v: string }[]>`SELECT VERSION() AS v`.catch(() => [{ v: "unknown" }]);
  const dbUrl = process.env.DATABASE_URL || "";
  const dbName = dbUrl.replace(/^mysql:\/\/[^/]+\//, "").split("?")[0] || "-";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">数据库</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            MySQL {version[0]?.v || ""} · 数据库 {dbName} · 表前缀 mac_
          </p>
        </div>
        <Button asChild>
          <a href="/api/admin/export">
            <Download className="size-4" />
            导出 JSON 备份
          </a>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
        {counts.map((c) => (
          <Card key={c.model}>
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{c.count.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">{c.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>连接与迁移说明</CardTitle>
          <CardDescription>导出文件为 JSON，包含除搜索缓存外的全部业务表，可用于迁移与审计。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">数据库连接：</strong>
            <code className="break-all">{dbUrl.replace(/:\/\/([^:]+):[^@]*@/, "://$1:***@")}</code>
          </p>
          <p>
            <strong className="text-foreground">切换数据库：</strong>修改 <code>.env</code> 中的 DATABASE_URL 后执行{" "}
            <code>npx prisma db push</code> 与 <code>npx prisma db seed</code>。
          </p>
          <div className="pt-2">
            <Button variant="link" className="h-auto p-0" asChild>
              <Link href="/admin/setting">
                前往系统设置
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <ImportForm />
    </div>
  );
}
