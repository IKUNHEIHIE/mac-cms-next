"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, LogIn } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/password-input";

export default function AdminLoginForm({ adminPath = "/admin" }: { adminPath?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pwd, setPwd] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ admin_name: name, admin_pwd: pwd }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "登录失败");
      router.push(adminPath);
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "登录失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="admin-name">管理员账号</Label>
        <Input
          id="admin-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoComplete="username"
          placeholder="admin"
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="admin-pwd">登录密码</Label>
        <PasswordInput
          id="admin-pwd"
          value={pwd}
          onChange={(e) => setPwd(e.target.value)}
          required
          autoComplete="current-password"
          placeholder="请输入密码"
        />
      </div>
      {msg ? (
        <Alert variant="destructive">
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      ) : null}
      <Button type="submit" className="mt-1 w-full" disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <LogIn />}
        {busy ? "登录中…" : "登录管理后台"}
      </Button>
    </form>
  );
}
