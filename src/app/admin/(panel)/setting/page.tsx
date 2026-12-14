import { getSettings } from "@/lib/settings";
import SettingsForm from "@/components/admin/SettingsForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "系统设置" };

export default async function SettingPage() {
  const settings = await getSettings();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">系统设置</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          管理站点基础信息、SEO 元数据与前台主题外观开关。
        </p>
      </div>
      <SettingsForm
        settings={settings as unknown as { site: Record<string, unknown>; theme: Record<string, unknown> }}
      />
    </div>
  );
}
