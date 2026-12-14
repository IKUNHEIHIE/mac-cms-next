import Link from "next/link";
import { Info, Pencil, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import CjRunButton from "@/components/admin/CjRunButton";
import { fmtTime } from "@/lib/maccms";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";
export const metadata = { title: "文章采集" };

export default async function CjRunPage() {
  const nodes = await prisma.cjNode.findMany({ orderBy: { nodeid: "asc" } });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">文章采集</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            按节点规则抓取列表页与正文，入库到文章分类。采集记录做 MD5 去重。
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/manage/cjnode/new">
            <Plus className="size-4" />
            新增采集节点
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>名称</TableHead>
                <TableHead>列表页模板</TableHead>
                <TableHead>上次采集</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {nodes.map((n) => (
                <TableRow key={n.nodeid}>
                  <TableCell className="text-muted-foreground">{n.nodeid}</TableCell>
                  <TableCell className="font-medium">{n.name}</TableCell>
                  <TableCell className="max-w-[420px] truncate text-muted-foreground">
                    {n.urlpage || "未配置"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {n.lastdate ? fmtTime(n.lastdate, true) : "-"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <CjRunButton nodeid={n.nodeid} />
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/admin/manage/cjnode/${n.nodeid}`}>
                          <Pencil className="size-3.5" />
                          编辑
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {nodes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    暂无采集节点
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Alert>
        <Info className="size-4" />
        <AlertTitle>规则说明</AlertTitle>
        <AlertDescription>
          列表页地址可用 <code>(*)</code> 表示页码；标题/正文使用正则表达式并取第一个捕获组，留空则用内置默认规则；
          URL 必须包含/排除支持多个关键词（排除用 <code>|</code> 分隔）。每次最多抓取 30 篇，避免对目标站造成压力。
        </AlertDescription>
      </Alert>
    </div>
  );
}
