"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Upload } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/confirm-dialog";

export default function ImportForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPendingFile(file);
  }

  async function confirmImport() {
    if (!pendingFile) return;
    setBusy(true);
    try {
      const text = await pendingFile.text();
      const parsed = JSON.parse(text);
      const tables = parsed.tables || parsed;
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tables }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "导入失败");
      const summary = Object.entries(data.counts || {})
        .map(([k, v]) => `${k} ${v}`)
        .join("，");
      toast.success(`导入完成：${summary}`);
      setPendingFile(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "导入失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-destructive">
          <Upload className="size-4" />
          导入 JSON 备份
        </CardTitle>
        <CardDescription>
          上传导出的 JSON 备份文件以恢复对应数据表。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>高危覆盖操作</AlertTitle>
          <AlertDescription>
            导入会先清空备份中出现的所有同名数据表再写入数据。请确认当前管理员账号包含在备份中，建议先导出当前备份。
          </AlertDescription>
        </Alert>
        <Input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={onChange}
        />
        <ConfirmDialog
          open={Boolean(pendingFile)}
          onOpenChange={(open) => {
            if (!open && !busy) setPendingFile(null);
          }}
          title="确认导入数据库备份"
          desc={`确定使用「${pendingFile?.name ?? ""}」覆盖同名数据表吗？此操作会先清空原表数据。`}
          confirmText="开始导入"
          destructive
          isLoading={busy}
          handleConfirm={confirmImport}
        />
      </CardContent>
    </Card>
  );
}
