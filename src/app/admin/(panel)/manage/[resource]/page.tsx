import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Search as SearchIcon } from "lucide-react";
import { prisma } from "@/lib/db";
import { getResource, defaultOrder } from "@/lib/adminResources";
import { fmtTime } from "@/lib/maccms";
import DeleteButton from "@/components/admin/DeleteButton";
import CollectNodeActions from "@/components/admin/CollectNodeActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function ResourceListPage({
  params,
  searchParams,
}: {
  params: Promise<{ resource: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const { resource } = await params;
  const sp = await searchParams;
  const def = getResource(resource);
  if (!def) notFound();
  const page = Math.max(1, Number(sp.page) || 1);
  const size = def.key === "type" ? 50 : 20;
  const q = (sp.q || "").trim();
  const where: Record<string, unknown> = {};
  if (q && def.searchFields.length) {
    where.OR = def.searchFields.map((f) => ({ [f]: { contains: q } }));
    if (/^\d+$/.test(q)) (where.OR as unknown[]).push({ [def.idField]: Number(q) });
  }
  const db = (prisma as unknown as Record<string, unknown>)[def.model] as {
    findMany: (args: unknown) => Promise<Record<string, unknown>[]>;
    count: (args: unknown) => Promise<number>;
  };
  let total: number;
  let list: Record<string, unknown>[];
  if (def.key === "type") {
    const all = (await db.findMany({ where, orderBy: { typeSort: "asc" }, take: 500 })) as Record<string, unknown>[];
    const bySort = (a: Record<string, unknown>, b: Record<string, unknown>) => Number(a.typeSort) - Number(b.typeSort);
    const parents = all.filter((r) => Number(r.typePid) === 0).sort(bySort);
    const ordered: Record<string, unknown>[] = [];
    for (const p of parents) {
      ordered.push(p);
      ordered.push(...all.filter((r) => Number(r.typePid) === Number(p.typeId)).sort(bySort));
    }
    for (const r of all) if (!ordered.includes(r)) ordered.push(r);
    total = all.length;
    list = ordered.slice((page - 1) * size, page * size);
  } else {
    [total, list] = await Promise.all([
      db.count({ where }),
      db.findMany({ where, orderBy: defaultOrder(def), skip: (page - 1) * size, take: size }),
    ]);
  }
  const pageCount = Math.max(1, Math.ceil(total / size));
  const typeRows = def.columns.some((c) => c.kind === "type")
    ? await prisma.type.findMany({ select: { typeId: true, typeName: true } })
    : [];
  const typeMap = new Map(typeRows.map((t) => [t.typeId, t.typeName]));

  const fmt = (col: (typeof def.columns)[number], row: Record<string, unknown>) => {
    const v = row[col.key];
    if (v === null || v === undefined) return "-";
    if (col.kind === "time") return fmtTime(Number(v), true);
    if (col.kind === "bool") {
      return (
        <Badge variant={Number(v) === 1 ? "default" : "secondary"}>
          {Number(v) === 1 ? "启用" : "禁用"}
        </Badge>
      );
    }
    if (col.kind === "type") return Number(v) === 0 ? "顶级" : typeMap.get(Number(v)) || String(v);
    if (col.kind === "system") {
      return (
        <Badge variant={Number(v) === 1 ? "secondary" : "outline"}>
          {Number(v) === 1 ? "系统默认" : "-"}
        </Badge>
      );
    }
    if (def.key === "type" && col.key === "typeName" && Number(row.typePid) > 0) {
      return (
        <span>
          <span className="pe-1 text-muted-foreground">└</span>
          {String(v)}
        </span>
      );
    }
    if (col.kind === "truncate") return String(v).slice(0, 40);
    return String(v);
  };

  const mk = (p: number) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (p > 1) qs.set("page", String(p));
    const s = qs.toString();
    return `/admin/manage/${def.key}${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{def.label}管理</h1>
          <p className="text-sm text-muted-foreground">共 {total.toLocaleString()} 条记录</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form action={`/admin/manage/${def.key}`} className="flex items-center gap-2">
            <Input
              name="q"
              defaultValue={q}
              placeholder={`搜索${def.label}…`}
              className="h-9 w-52 sm:w-64"
            />
            <Button type="submit" variant="outline" size="sm" className="h-9">
              <SearchIcon className="size-4" />
              搜索
            </Button>
          </form>
          <Button size="sm" className="h-9" asChild>
            <Link href={`/admin/manage/${def.key}/new`}>
              <Plus className="size-4" />
              新增
            </Link>
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              {def.columns.map((c) => (
                <TableHead key={c.key}>{c.label}</TableHead>
              ))}
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((row) => (
              <TableRow key={String(row[def.idField])}>
                {def.columns.map((c) => (
                  <TableCell key={c.key}>{fmt(c, row)}</TableCell>
                ))}
                <TableCell className="text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    {def.key === "collect" ? (
                      <CollectNodeActions
                        nodeId={Number(row.collectId)}
                        nodeName={String(row.collectName || "")}
                        format={Number(row.collectType) === 1 ? "xml" : Number(row.collectType) === 2 ? "json" : "auto"}
                      />
                    ) : null}
                    <Button variant="ghost" size="sm" asChild className="h-7 px-2 text-xs">
                      <Link href={`/admin/manage/${def.key}/${row[def.idField]}`}>编辑</Link>
                    </Button>
                    {def.key === "type" && Number(row.typeSystem) === 1 ? (
                      <Badge variant="outline" className="text-xs font-normal">
                        默认分组
                      </Badge>
                    ) : (
                      <DeleteButton resource={def.key} id={Number(row[def.idField])} />
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {list.length === 0 ? (
              <TableRow>
                <TableCell colSpan={def.columns.length + 1} className="h-24 text-center text-muted-foreground">
                  暂无数据
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      {pageCount > 1 ? (
        <div className="flex items-center justify-center gap-2">
          {page > 1 ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={mk(page - 1)}>上一页</Link>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              上一页
            </Button>
          )}
          <span className="px-2 text-sm text-muted-foreground tabular-nums">
            第 {page} / {pageCount} 页
          </span>
          {page < pageCount ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={mk(page + 1)}>下一页</Link>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              下一页
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
