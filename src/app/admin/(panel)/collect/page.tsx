import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { prisma } from "@/lib/db";
import { LZ_API } from "@/lib/collect";
import CollectForm from "@/components/admin/CollectForm";
import { fmtTime } from "@/lib/maccms";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "添加采集节点" };

export default async function CollectPage() {
  const [vodCount, lastVod] = await Promise.all([
    prisma.vod.count(),
    prisma.vod.findFirst({ orderBy: { vodTime: "desc" }, select: { vodTime: true, vodName: true } }),
  ]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">添加采集节点</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            当前影片 {vodCount.toLocaleString()} 部，最近更新：
            {lastVod ? `${lastVod.vodName}（${fmtTime(lastVod.vodTime, true)}）` : "暂无"}
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/admin/manage/collect">
            管理采集节点
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>

      <CollectForm defaultApi={LZ_API} />

      <Alert>
        <Info className="size-4" />
        <AlertTitle>采集说明</AlertTitle>
        <AlertDescription>
          本功能兼容苹果CMS v10 资源站接口（ac=list / ac=detail），会自动下载分类、影片、播放地址与演员信息。
          先在资源站确认接口可访问，再导入分类，最后按需采集页数。重复采集会按影片 ID 自动更新，不会产生重复数据。
        </AlertDescription>
      </Alert>
    </div>
  );
}
