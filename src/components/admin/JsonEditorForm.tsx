"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function JsonEditorForm({
  field,
  initial,
  help,
  submitText = "保存",
  rows = 14,
  onSaved,
}: {
  field: "players" | "timming" | "urlsend" | "domain";
  initial: unknown;
  help?: string;
  submitText?: string;
  rows?: number;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [text, setText] = useState(JSON.stringify(initial, null, 2));
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        throw new Error("JSON 格式不正确");
      }
      const res = await fetch("/api/admin/extra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      toast.success("已保存");
      onSaved?.();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <Textarea
        rows={rows}
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className="font-mono text-xs leading-6"
      />
      {help ? <p className="text-xs leading-6 text-muted-foreground">{help}</p> : null}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          <Save className="size-4" />
          {busy ? "保存中…" : submitText}
        </Button>
      </div>
    </form>
  );
}
