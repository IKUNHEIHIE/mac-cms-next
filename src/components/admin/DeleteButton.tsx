"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";

export default function DeleteButton({ resource, id }: { resource: string; id: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function del() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/resource/${resource}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "删除失败");
      setOpen(false);
      toast.success("已删除记录");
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
        onClick={() => setOpen(true)}
        disabled={busy}
        className="h-7 px-2 text-xs text-destructive hover:text-destructive"
      >
        删除
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="确认删除"
        desc="确定要删除这条记录吗？此操作不可撤销。"
        confirmText={busy ? "删除中…" : "确认删除"}
        cancelBtnText="取消"
        destructive
        isLoading={busy}
        handleConfirm={del}
        className="sm:max-w-sm"
      />
    </>
  );
}
