import { getExtra } from "@/lib/extraSettings";
import AdsForm from "@/components/admin/AdsForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "广告管理" };

export default async function AdsPage() {
  const extra = await getExtra();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">广告管理</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          对应 MXone V10.6 主题的广告位。图片广告与文字广告二选一，留空则显示文字。
        </p>
      </div>
      <AdsForm ads={extra.ads} />
    </div>
  );
}
