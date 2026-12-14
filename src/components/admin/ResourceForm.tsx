"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import type { ResourceDef } from "@/lib/adminResources";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PasswordInput } from "@/components/password-input";

const NATIVE_SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30";

export default function ResourceForm({
  def,
  id,
  initial,
}: {
  def: ResourceDef;
  id?: number;
  initial: Record<string, string>;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/admin/resource/${def.key}`, {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { ...values, id } : values),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      setOk(true);
      const text = data.msg || "保存成功";
      setMsg(text);
      toast.success(text);
      router.push(`/admin/manage/${def.key}`);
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

  return (
    <form onSubmit={submit} className="space-y-5">
      <Card>
        <CardContent className="pt-0">
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 lg:grid-cols-2">
            {!id ? (
              <div className="grid gap-2">
                <Label>{def.idField}（留空自动编号）</Label>
                <Input
                  type="number"
                  value={values[def.idField] || ""}
                  onChange={(e) => setValues({ ...values, [def.idField]: e.target.value })}
                />
              </div>
            ) : null}
            {def.fields.map((f) => (
              <div key={f.key} className={`grid gap-2 ${f.type === "textarea" ? "lg:col-span-2" : ""}`}>
                <Label>{f.label}</Label>
                {f.type === "textarea" ? (
                  <Textarea
                    rows={f.rows || 4}
                    value={values[f.key] || ""}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  />
                ) : f.type === "select" ? (
                  <select
                    value={values[f.key] || ""}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                    className={NATIVE_SELECT_CLASS}
                  >
                    <option value="">请选择</option>
                    {f.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : f.type === "password" ? (
                  <PasswordInput
                    value={values[f.key] || ""}
                    placeholder="留空则不修改"
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  />
                ) : (
                  <Input
                    type={f.type === "number" ? "number" : "text"}
                    value={values[f.key] || ""}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  />
                )}
                {f.help ? <p className="text-xs text-muted-foreground">{f.help}</p> : null}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>
          {busy ? "保存中…" : "保存"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push(`/admin/manage/${def.key}`)}>
          返回列表
        </Button>
        {msg ? <span className={`text-sm ${ok ? "text-emerald-600" : "text-destructive"}`}>{msg}</span> : null}
      </div>
    </form>
  );
}
