import Link from "next/link";
import { ExternalLink, Info, Settings } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";
export const metadata = { title: "模板管理" };

const PAGES = [
  ["首页", "/", "mxone/index/index.html"],
  ["分类筛选", "/vod/show", "mxone/vod/show.html"],
  ["视频分类", "/vod/type/[id]", "mxone/vod/type.html"],
  ["视频详情", "/vod/detail/[id]", "mxone/vod/detail.html"],
  ["播放页", "/vod/play/[id]/[sid]/[nid]", "mxone/vod/play.html"],
  ["搜索页", "/vod/search", "mxone/vod/search.html"],
  ["文章列表", "/art/type/[id]", "mxone/art/type.html"],
  ["文章详情", "/art/detail/[id]", "mxone/art/detail.html"],
  ["专题", "/topic", "mxone/topic/index.html"],
  ["演员", "/actor/[id]", "mxone/actor/detail.html"],
  ["会员中心", "/user", "mxone/user/index.html"],
];

export default async function TemplatePage() {
  const settings = await getSettings();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">模板管理</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          查看前台影视主题状态与 Next.js 页面路由映射。
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle>MXone V10.6 影视主题</CardTitle>
            <CardDescription>MXone V10.6 Tailwind CSS 前台模板 · React Server Components</CardDescription>
          </div>
          <Button asChild size="sm">
            <Link href="/admin/setting">
              <Settings className="size-4" />
              主题设置
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">当前主题</p>
              <p className="mt-1 font-medium">{settings.theme.name}</p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">默认外观</p>
              <p className="mt-1 font-medium">
                {settings.theme.defaultMode === "dark" ? "深色夜间（Dark）" : "淡蓝白底（Sky）"}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">首页轮播</p>
              <div className="mt-1">
                <Badge variant={settings.theme.banner ? "default" : "secondary"}>
                  {settings.theme.banner ? "开启" : "关闭"}
                </Badge>
              </div>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">导航分类数</p>
              <p className="mt-1 font-medium">{settings.theme.navIds.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>页面与模板对照</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>页面</TableHead>
                <TableHead>路由</TableHead>
                <TableHead>对应模板</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PAGES.map(([name, route, file]) => (
                <TableRow key={route}>
                  <TableCell className="font-medium">{name}</TableCell>
                  <TableCell>
                    {route.includes("[") ? (
                      <code className="text-xs text-muted-foreground">{route}</code>
                    ) : (
                      <Link
                        href={route}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                      >
                        {route}
                        <ExternalLink className="size-3" />
                      </Link>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{file}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Alert>
        <Info className="size-4" />
        <AlertTitle>架构说明</AlertTitle>
        <AlertDescription>
          原苹果CMS模板引擎的 {`{maccms:vod}`}、{`{maccms:type}`} 等标签，已改写为服务端数据库查询与 React Server Components；
          前台样式基于 Tailwind CSS v4 与 MXone V10.6 设计规范重构，支持淡蓝白底（Sky）与深色夜间（Dark）双模式。
        </AlertDescription>
      </Alert>
    </div>
  );
}
