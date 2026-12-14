import { prisma } from "@/lib/db";
import UploadForm from "@/components/admin/UploadForm";
import { fmtTime } from "@/lib/maccms";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";
export const metadata = { title: "文件上传" };

export default async function UploadPage() {
  const list = await prisma.annex.findMany({ orderBy: { annexId: "desc" }, take: 20 });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">文件上传</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          上传本地图片、视频或播放列表文件，并查看最近上传记录。
        </p>
      </div>

      <UploadForm />

      <Card>
        <CardHeader>
          <CardTitle>最近上传</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>文件</TableHead>
                <TableHead>大小</TableHead>
                <TableHead>类型</TableHead>
                <TableHead>时间</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((a) => (
                <TableRow key={a.annexId}>
                  <TableCell>
                    <a
                      href={a.annexFile}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {a.annexFile}
                    </a>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {(a.annexSize / 1024).toFixed(0)} KB
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{a.annexType}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {fmtTime(a.annexTime, true)}
                  </TableCell>
                </TableRow>
              ))}
              {list.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                    暂无上传记录
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
