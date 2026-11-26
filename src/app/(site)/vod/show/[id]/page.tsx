import type { Metadata } from "next";
import { notFound } from "next/navigation";
import VodShowView from "@/components/site/VodShowView";
import { prisma } from "@/lib/db";
import { typeSeoFor } from "@/lib/typeSeo";
import { parsePositiveId, type ShowSearchParams } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

type Params = { id: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { id } = await params;
  const typeId = parsePositiveId(id);
  if (!typeId) return { title: "片库筛选" };

  const type = await prisma.type.findUnique({ where: { typeId } });
  if (!type || type.typeStatus !== 1 || type.typeMid !== 1) return { title: "片库筛选" };

  const seo = typeSeoFor(type.typeId, type.typeName);
  return {
    title: type.typeTitle || `${type.typeName}片库筛选`,
    description: type.typeDes || seo.description,
    keywords: type.typeKey || seo.keywords,
  };
}

export default async function VodShowPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<ShowSearchParams>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const typeId = parsePositiveId(id);
  if (!typeId) notFound();

  const type = await prisma.type.findUnique({ where: { typeId } });
  if (!type || type.typeStatus !== 1 || type.typeMid !== 1) notFound();

  return <VodShowView type={type} searchParams={sp} />;
}
