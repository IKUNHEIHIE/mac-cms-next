import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs, { type BreadcrumbItem } from "@/components/site/VodBreadcrumbs";
import { parseInt32Id } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits, stripTags } from "@/lib/maccms";
import { safeHtml } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const roleId = parseInt32Id(id);
  if (!roleId) return { title: "角色详情" };

  const role = await prisma.role.findUnique({ where: { roleId } });
  if (!role) return { title: "角色详情" };

  return {
    title: role.roleName || "角色详情",
    description: stripTags(role.roleContent || "").slice(0, 120),
  };
}

export default async function RolePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const roleId = parseInt32Id(id);
  if (!roleId) notFound();

  const role = await prisma.role.findUnique({ where: { roleId } });
  if (!role) notFound();

  const validActorId = role.roleRid > 0 && role.roleRid <= 2_147_483_647 ? role.roleRid : null;
  const [actor, otherRoles] = validActorId
    ? await Promise.all([
        prisma.actor.findUnique({ where: { actorId: validActorId } }),
        prisma.role.findMany({
          where: { roleRid: validActorId, roleId: { not: roleId }, roleStatus: 1 },
          take: 8,
        }),
      ])
    : [null, []];

  const breadcrumbs: BreadcrumbItem[] = [
    { label: "首页", href: "/" },
    { label: "演员库", href: "/actor" },
  ];
  if (actor) {
    breadcrumbs.push({ label: actor.actorName, href: `/actor/${actor.actorId}` });
  }
  breadcrumbs.push({ label: role.roleName, href: `/role/${role.roleId}` });

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs items={breadcrumbs} />

      <section className="mx-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start gap-5 sm:gap-7">
          <div className="relative aspect-[3/4] w-40 sm:w-44 shrink-0 overflow-hidden rounded-2xl border border-mx-border bg-mx-soft shadow-sm">
            <PosterImage
              src={role.rolePic || actor?.actorPic}
              alt={role.roleName}
              className="h-full w-full object-cover object-top"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-mx-text">
                  {role.roleName}
                </h1>
                {role.roleEn ? (
                  <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs text-mx-muted">
                    {role.roleEn}
                  </span>
                ) : null}
              </div>
              {role.roleRemarks ? (
                <p className="text-sm text-mx-muted">{role.roleRemarks}</p>
              ) : null}
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-mx-border bg-mx-soft/60 p-4 text-sm">
              <div>
                <dt className="text-xs text-mx-muted">饰演演员</dt>
                <dd className="mt-1 font-semibold text-mx-text">
                  {actor ? (
                    <Link
                      href={`/actor/${actor.actorId}`}
                      className="inline-flex items-center gap-1.5 text-mx-accent hover:underline underline-offset-4"
                    >
                      <span>{actor.actorName}</span>
                      <MxIcon name="chevronRight" className="h-4 w-4" />
                    </Link>
                  ) : (
                    <span>{role.roleActor || "未知"}</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-mx-muted">角色人气</dt>
                <dd className="mt-1 font-semibold text-mx-text tabular-nums">
                  {fmtHits(role.roleHits)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {role.roleContent?.trim() ? (
        <section className="mx-card p-5 sm:p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
            <MxIcon name="info" className="h-5 w-5 text-mx-accent" />
            <span>角色介绍</span>
          </h2>
          <div
            className="space-y-3 text-sm sm:text-base leading-relaxed text-mx-text break-words [&_p]:leading-relaxed [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-xl [&_a]:text-mx-accent [&_a]:underline [&_a]:underline-offset-4"
            dangerouslySetInnerHTML={{ __html: safeHtml(role.roleContent) }}
          />
        </section>
      ) : null}

      {otherRoles.length > 0 && actor ? (
        <section className="mx-card p-5 sm:p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
            <MxIcon name="user" className="h-5 w-5 text-mx-accent" />
            <span>{actor.actorName} 的其他角色</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {otherRoles.map((item) => (
              <Link key={item.roleId} href={`/role/${item.roleId}`} className="mx-pill text-xs sm:text-sm">
                {item.roleName}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
