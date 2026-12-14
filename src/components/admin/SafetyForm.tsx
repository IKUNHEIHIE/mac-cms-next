"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import type { SafetyConfig } from "@/lib/extraSettings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export default function SafetyForm({
  safety,
  currentIp,
  captchaEnabled,
}: {
  safety: SafetyConfig;
  currentIp: string;
  captchaEnabled: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState(safety);
  const [captcha, setCaptcha] = useState(captchaEnabled);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/extra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ safety: values, captcha: { enabled: captcha ? 1 : 0 } }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      setOk(true);
      setMsg("安全设置已保存");
      toast.success("安全设置已保存");
      router.refresh();
    } catch (err) {
      setOk(false);
      const text = err instanceof Error ? err.message : "保存失败";
      setMsg(text);
      toast.error(text);
    } finally {
      setBusy(false);
    }
  }

  const selfBlocked =
    currentIp &&
    values.ipBlacklist.split(/[\s,;，；]+/).some((r) => {
      const rule = r.trim();
      if (!rule) return false;
      return rule.endsWith("*") ? currentIp.startsWith(rule.slice(0, -1)) : rule === currentIp;
    });

  return (
    <form onSubmit={save} className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>IP 黑名单</CardTitle>
          <CardDescription>
            每行或逗号分隔一个 IP，支持前缀通配（如 203.0.113.*）。命中后前台、会员中心、后台与登录/评论接口均会拒绝访问。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            rows={8}
            value={values.ipBlacklist}
            onChange={(e) => setValues({ ...values, ipBlacklist: e.target.value })}
            placeholder={"1.2.3.4\n203.0.113.*"}
            className="font-mono text-sm"
          />
          <p className="text-sm text-muted-foreground">
            当前访问 IP：<code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{currentIp}</code>
          </p>
          {values.ipBlacklist && selfBlocked ? (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertDescription>当前 IP 已在黑名单中，保存后您将无法再访问本站</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>受限提示</CardTitle>
          <CardDescription>可选：访问受限时展示的说明文字</CardDescription>
        </CardHeader>
        <CardContent>
          <Input
            value={values.notice}
            onChange={(e) => setValues({ ...values, notice: e.target.value })}
            placeholder="可选：访问受限时展示的说明"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>登录验证码</CardTitle>
        </CardHeader>
        <CardContent>
          <label className="flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm">
            <span>会员登录 / 注册需要输入算术验证码</span>
            <Switch checked={captcha} onCheckedChange={setCaptcha} />
          </label>
        </CardContent>
      </Card>

      <div className="flex items-center gap-4">
        <Button type="submit" disabled={busy}>
          {busy ? "保存中…" : "保存安全设置"}
        </Button>
        {msg ? <span className={`text-sm ${ok ? "text-emerald-600" : "text-destructive"}`}>{msg}</span> : null}
      </div>
    </form>
  );
}
