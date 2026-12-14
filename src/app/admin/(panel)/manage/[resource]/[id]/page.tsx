import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { getResource } from "@/lib/adminResources";
import ResourceForm from "@/components/admin/ResourceForm";
import CollectBindForm from "@/components/admin/CollectBindForm";
import CollectPlayerUploader from "@/components/admin/CollectPlayerUploader";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export const dynamic = "force-dynamic";

export default async function ResourceEditPage({
  params,
}: {
  params: Promise<{ resource: string; id: string }>;
}) {
  const { resource, id } = await params;
  const def = getResource(resource);
  if (!def) notFound();
  const idNum = Number(id);
  if (!Number.isFinite(idNum)) notFound();
  const db = (prisma as unknown as Record<string, unknown>)[def.model] as {
    findUnique: (args: unknown) => Promise<Record<string, unknown> | null>;
  };
  const row = await db.findUnique({ where: { [def.idField]: idNum } });
  if (!row) notFound();
  const localTypes =
    def.key === "collect"
      ? await prisma.type.findMany({
          orderBy: { typeSort: "asc" },
          select: { typeId: true, typeName: true, typePid: true, typeMid: true },
        })
      : [];
  const initial: Record<string, string> = {};
  for (const f of def.fields) {
    const v = row[f.key];
    initial[f.key] = v === null || v === undefined ? "" : String(v);
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" asChild>
          <Link href={`/admin/manage/${def.key}`}>
            <ArrowLeft className="size-4" />
            返回{def.label}列表
          </Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">
          编辑{def.label} #{id}
        </h1>
      </div>

      <ResourceForm def={def} id={idNum} initial={initial} />

      {def.key === "collect" ? (
        <div className="space-y-4 pt-2">
          <Separator />
          <div>
            <h2 className="text-lg font-semibold tracking-tight">采集分类绑定</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              把资源站分类映射到本站分类；绑定按接口地址保存，同接口的所有节点共用。未绑定时沿用资源站原分类 ID。
            </p>
          </div>
          {String(row.collectUrl || "").trim() ? (
            <CollectBindForm
              initialApi={String(row.collectUrl)}
              localTypes={localTypes}
              lockApi
              autoLoad
              format={
                Number(row.collectType) === 1
                  ? "xml"
                  : Number(row.collectType) === 2
                    ? "json"
                    : "auto"
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              请先保存资源站接口地址，再配置分类绑定。
            </p>
          )}
          <CollectPlayerUploader
            collectId={idNum}
            initial={{
              name: String(row.collectPlayerName || ""),
              from: String(row.collectPlayerFrom || ""),
              file: String(row.collectPlayerFile || ""),
              type: String(row.collectPlayerType || ""),
              status: Number(row.collectPlayerStatus) || 0,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
