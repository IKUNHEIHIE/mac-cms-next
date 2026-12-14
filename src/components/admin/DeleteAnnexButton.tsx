"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";

export default function DeleteAnnexButton({ id }: { id: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/annex/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "删除失败");
      toast.success("已删除文件及记录");
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "删除失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={() => setOpen(true)}
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
        {busy ? "删除中" : "删除"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="删除附件"
        desc="确定删除该文件及数据库记录吗？此操作不可撤销。"
        confirmText="确认删除"
        destructive
        isLoading={busy}
        handleConfirm={handleConfirm}
      />
    </>
  );
}
