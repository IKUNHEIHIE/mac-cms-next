import type { Metadata } from "next";
import VodShowView from "@/components/site/VodShowView";
import { getSiteContext } from "@/lib/site";
import { typeSeoFor } from "@/lib/typeSeo";
import type { ShowSearchParams } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { navTypes, types } = await getSiteContext();
  const first = navTypes[0] ?? types[0] ?? null;
  if (!first) {
    return { title: "片库筛选" };
  }
  const seo = typeSeoFor(first.typeId, first.typeName);
  return {
    title: `${first.typeName}片库筛选`,
    description: seo.description,
    keywords: seo.keywords,
  };
}

export default async function VodShowRootPage({
  searchParams,
}: {
  searchParams: Promise<ShowSearchParams>;
}) {
  const [sp, { navTypes, types }] = await Promise.all([searchParams, getSiteContext()]);
  const first = navTypes[0] ?? types[0] ?? null;
  return <VodShowView type={first} searchParams={sp} />;
}
