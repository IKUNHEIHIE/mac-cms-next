import { getExtra, requestIp, ipMatches } from "@/lib/extraSettings";
import SafetyForm from "@/components/admin/SafetyForm";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";
export const metadata = { title: "安全设置" };

export default async function SafetyPage() {
  const [extra, ip] = await Promise.all([getExtra(), requestIp()]);
  const blocked = ipMatches(ip, extra.safety.ipBlacklist);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">安全设置</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>当前 IP：{ip}</span>
          <Badge variant={blocked ? "destructive" : "secondary"}>
            {blocked ? "已命中黑名单" : "未命中黑名单"}
          </Badge>
        </div>
      </div>
      <SafetyForm
        safety={extra.safety}
        currentIp={ip}
        captchaEnabled={Boolean(extra.captcha.enabled)}
      />
    </div>
  );
}
