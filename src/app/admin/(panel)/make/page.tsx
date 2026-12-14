import { Info } from "lucide-react";
import { prisma } from "@/lib/db";
import RefreshButton from "@/components/admin/RefreshButton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";
export const metadata = { title: "缓存与生成" };

export default async function MakePage() {
  const [vods, arts] = await Promise.all([prisma.vod.count(), prisma.art.count()]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">缓存与生成</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          刷新服务端与页面缓存，使最新数据库变更立即生效。
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>全站缓存刷新</CardTitle>
          <CardDescription>
            原苹果CMS支持生成静态 HTML。本项目采用 Next.js 服务端渲染（SSR），页面读取最新数据库与 L1/Redis 缓存；需要立即失效缓存时可在此一键刷新。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RefreshButton />
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">影片总数</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{vods.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">文章总数</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{arts.toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

      <Alert>
        <Info className="size-4" />
        <AlertTitle>说明</AlertTitle>
        <AlertDescription>
          定时任务、URL 推送、镜像域名等原系统工具，在 Next.js 部署环境中分别由内置定时调度、百度推送 API、
          反向代理与 CDN 配置承担；可在对应侧边栏菜单中进行可视化配置。
        </AlertDescription>
      </Alert>
    </div>
  );
}
