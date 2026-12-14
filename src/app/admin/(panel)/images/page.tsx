import { prisma } from "@/lib/db";
import UploadForm from "@/components/admin/UploadForm";
import DeleteAnnexButton from "@/components/admin/DeleteAnnexButton";
import { fmtTime } from "@/lib/maccms";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";
export const metadata = { title: "媒体库" };

const IMAGES = ["jpg", "jpeg", "png", "gif", "webp", "svg"];

export default async function ImagesPage() {
  const list = await prisma.annex.findMany({
    where: { annexType: { in: IMAGES } },
    orderBy: { annexId: "desc" },
    take: 60,
  });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">媒体库</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          已上传图片 {list.length} 张，可直接复制地址用于封面或广告位。
        </p>
      </div>

      <UploadForm />

      {list.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            暂无图片，先上传一张吧。
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
          {list.map((a) => (
            <Card key={a.annexId} className="overflow-hidden">
              <div
                className="aspect-[4/3] w-full bg-muted"
                style={{
                  backgroundImage: `url(${a.annexFile})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <CardContent className="space-y-2 p-3">
                <code className="block truncate rounded border bg-muted/50 px-1.5 py-1 text-[11px] text-muted-foreground select-all">
                  {a.annexFile}
                </code>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {(a.annexSize / 1024).toFixed(0)} KB · {fmtTime(a.annexTime)}
                  </span>
                  <DeleteAnnexButton id={a.annexId} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
