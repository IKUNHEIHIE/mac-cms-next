import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getResource } from "@/lib/adminResources";
import ResourceForm from "@/components/admin/ResourceForm";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ResourceNewPage({
  params,
}: {
  params: Promise<{ resource: string }>;
}) {
  const { resource } = await params;
  const def = getResource(resource);
  if (!def) notFound();
  const initial: Record<string, string> = {};
  for (const f of def.fields) initial[f.key] = f.key === def.idField ? "" : "";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" asChild>
          <Link href={`/admin/manage/${def.key}`}>
            <ArrowLeft className="size-4" />
            返回{def.label}列表
          </Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">新增{def.label}</h1>
      </div>
      <ResourceForm def={def} initial={initial} />
    </div>
  );
}
