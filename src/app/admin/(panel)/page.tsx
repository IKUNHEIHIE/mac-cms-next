import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import bcrypt from "bcryptjs";
import {
  AlertTriangle,
  CloudDownload,
  Database,
  ExternalLink,
  Film,
  FolderTree,
  MessageSquare,
  Server,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { fmtTime } from "@/lib/maccms";
import { getSessionAdmin } from "@/lib/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const dynamic = "force-dynamic";
export const metadata = { title: "控制台" };

export default async function AdminDashboard() {
  const [
    vodCount,
    userCount,
    commentCount,
    todayVod,
    latestVods,
    latestUsers,
    latestComments,
    gbookCount,
    typeCount,
    pkgRaw,
    dbVersionRows,
  ] = await Promise.all([
    prisma.vod.count(),
    prisma.user.count(),
    prisma.comment.count(),
    prisma.vod.count({ where: { vodTime: { gte: Math.floor(Date.now() / 1000) - 86400 } } }),
    prisma.vod.findMany({
      orderBy: { vodTime: "desc" },
      take: 8,
      select: { vodId: true, vodName: true, vodTime: true, vodRemarks: true },
    }),
    prisma.user.findMany({
      orderBy: { userRegTime: "desc" },
      take: 6,
      select: { userId: true, userName: true, userRegTime: true },
    }),
    prisma.comment.findMany({
      orderBy: { commentTime: "desc" },
      take: 6,
      select: { commentId: true, commentName: true, commentContent: true, commentTime: true },
    }),
    prisma.gbook.count({ where: { gbookStatus: 1 } }),
    prisma.type.count(),
    readFile(path.join(process.cwd(), "package.json"), "utf8").catch(() => "{}"),
    prisma.$queryRaw<{ v: string }[]>`SELECT VERSION() AS v`.catch(() => [{ v: "unknown" }]),
  ]);

  const pkg = JSON.parse(pkgRaw || "{}") as {
    version?: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const dbVersion = dbVersionRows[0]?.v || "unknown";
  const session = await getSessionAdmin();
  const admin = session ? await prisma.admin.findUnique({ where: { adminId: session.aid } }) : null;
  const defaultPwd = admin ? await bcrypt.compare("admin123", admin.adminPwd) : false;

  const statCards = [
    {
      label: "影片总数",
      value: vodCount.toLocaleString(),
      sub: `24 小时内新增 +${todayVod}`,
      href: "/admin/manage/vod",
      icon: Film,
    },
    {
      label: "会员总数",
      value: userCount.toLocaleString(),
      sub: "已注册前台会员",
      href: "/admin/manage/user",
      icon: Users,
    },
    {
      label: "评论总数",
      value: commentCount.toLocaleString(),
      sub: `公开留言 ${gbookCount} 条`,
      href: "/admin/manage/comment",
      icon: MessageSquare,
    },
    {
      label: "分类数量",
      value: typeCount.toLocaleString(),
      sub: "频道与子分类",
      href: "/admin/manage/type",
      icon: FolderTree,
    },
  ];

  return (
    <div className="space-y-6">
      {defaultPwd ? (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>安全警告：仍在沿用初始密码</AlertTitle>
          <AlertDescription>
            <span>当前管理员账号仍在使用默认密码 admin123，存在被暴力破解的风险。</span>
            {admin ? (
              <Link
                href={`/admin/manage/admin/${admin.adminId}`}
                className="font-semibold underline underline-offset-4"
              >
                立即修改密码
              </Link>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">控制台</h1>
          <p className="text-sm text-muted-foreground">
            今日新增 {todayVod} 部影片 · 共 {typeCount} 个分类 · {gbookCount} 条公开留言
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/" target="_blank">
              <ExternalLink />
              打开前台
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/admin/collect">
              <CloudDownload />
              一键采集
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <Link key={card.label} href={card.href} className="block transition-opacity hover:opacity-90">
            <Card className="gap-2 py-5">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{card.label}</CardTitle>
                <card.icon className="size-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">{card.value}</div>
                <p className="mt-1 text-xs text-muted-foreground">{card.sub}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
        <Card className="col-span-1 lg:col-span-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>最新影片</CardTitle>
              <CardDescription>最近更新的 8 部影视资源</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/manage/vod">查看全部</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="divide-y">
              {latestVods.map((v) => (
                <div key={v.vodId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <Link
                    href={`/admin/manage/vod/${v.vodId}`}
                    className="min-w-0 flex-1 truncate font-medium hover:text-primary hover:underline"
                  >
                    {v.vodName}
                  </Link>
                  <div className="flex shrink-0 items-center gap-2">
                    {v.vodRemarks ? <Badge variant="secondary">{v.vodRemarks}</Badge> : null}
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {fmtTime(v.vodTime)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-1 lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>最新会员</CardTitle>
              <CardDescription>最近注册的 6 位会员</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/manage/user">查看全部</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="divide-y">
              {latestUsers.map((u) => (
                <div key={u.userId} className="flex items-center justify-between py-2.5 text-sm">
                  <Link
                    href={`/admin/manage/user/${u.userId}`}
                    className="font-medium hover:text-primary hover:underline"
                  >
                    {u.userName}
                  </Link>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {fmtTime(u.userRegTime)}
                  </span>
                </div>
              ))}
              {latestUsers.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">暂无会员数据</p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>最新评论</CardTitle>
            <CardDescription>最新提交的 6 条用户评论</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/manage/comment">审核评论</Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {latestComments.map((c) => (
              <div key={c.commentId} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <span className="font-medium">{c.commentName || "游客"}</span>
                  <span className="ms-2 text-muted-foreground">{c.commentContent}</span>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {fmtTime(c.commentTime, true)}
                </span>
              </div>
            ))}
            {latestComments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">暂无评论数据</p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Separator />

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">系统信息</h2>
          <p className="text-sm text-muted-foreground">当前服务端运行环境、数据概况与维护说明</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">运行环境</CardTitle>
              <Server className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-muted-foreground">应用版本</dt>
                <dd className="font-medium">{pkg.version || "-"}</dd>
                <dt className="text-muted-foreground">Node.js</dt>
                <dd className="font-medium">{process.version}</dd>
                <dt className="text-muted-foreground">Next.js</dt>
                <dd className="font-medium">{pkg.dependencies?.next || "-"}</dd>
                <dt className="text-muted-foreground">React</dt>
                <dd className="font-medium">{pkg.dependencies?.react || "-"}</dd>
                <dt className="text-muted-foreground">数据库</dt>
                <dd className="font-medium">{dbVersion}</dd>
                <dt className="text-muted-foreground">Prisma</dt>
                <dd className="font-medium">{pkg.devDependencies?.prisma || "-"}</dd>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">数据概况</CardTitle>
              <Database className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-muted-foreground">影片总数</dt>
                <dd className="font-medium tabular-nums">{vodCount.toLocaleString()}</dd>
                <dt className="text-muted-foreground">会员总数</dt>
                <dd className="font-medium tabular-nums">{userCount.toLocaleString()}</dd>
                <dt className="text-muted-foreground">前台主题</dt>
                <dd className="font-medium">MXone V10.6（Tailwind CSS）</dd>
                <dt className="text-muted-foreground">后台模板</dt>
                <dd className="font-medium">Shadcn Admin</dd>
                <dt className="text-muted-foreground">数据接口</dt>
                <dd className="font-mono text-xs">/api/provide/vod</dd>
              </dl>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="space-y-2 pt-0 text-sm leading-7 text-muted-foreground">
            <p>
              <strong className="text-foreground">升级方式：</strong>
              拉取最新代码后执行 <code className="rounded bg-muted px-1.5 py-0.5 text-xs">npm install</code>、
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs">npx prisma db push</code>、
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs">npm run build</code>。
            </p>
            <p>
              <strong className="text-foreground">安全建议：</strong>
              上线前修改默认管理员密码，设置强随机 AUTH_SECRET；HTTPS 部署时设置 COOKIE_SECURE=1，并仅上传可信的播放器文件。
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { href: "/admin/manage/type", label: "分类管理" },
          { href: "/admin/setting", label: "系统设置" },
          { href: "/admin/database", label: "数据备份" },
          { href: "/admin/timming", label: "定时任务" },
        ].map((q) => (
          <Button key={q.href} variant="outline" asChild className="h-11">
            <Link href={q.href}>{q.label}</Link>
          </Button>
        ))}
      </div>
    </div>
  );
}
