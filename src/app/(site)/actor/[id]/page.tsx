import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import PosterImage from "@/components/site/PosterImage";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import VodCard from "@/components/site/VodCard";
import { parseInt32Id } from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtHits, stripTags } from "@/lib/maccms";
import { safeHtml } from "@/lib/sanitize";
import { searchActorVodIds } from "@/lib/searchIndex";
import { getSiteContext } from "@/lib/site";
import { vodCardSelect } from "@/lib/vodQuery";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const actorId = parseInt32Id(id);
  if (!actorId) return { title: "演员详情" };

  const actor = await prisma.actor.findUnique({ where: { actorId } });
  if (!actor) return { title: "演员详情" };

  return {
    title: actor.actorName || "演员详情",
    description: stripTags(actor.actorBlurb || actor.actorContent || "").slice(0, 120),
  };
}

export default async function ActorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actorId = parseInt32Id(id);
  if (!actorId) notFound();

  const actor = await prisma.actor.findUnique({ where: { actorId } });
  if (!actor) notFound();

  const [{ settings }, workIds, roles] = await Promise.all([
    getSiteContext(),
    searchActorVodIds(actor.actorName, 24),
    prisma.role.findMany({ where: { roleRid: actor.actorId, roleStatus: 1 }, take: 20 }),
  ]);

  const playlink = Number(settings.theme.playlink) === 1 ? 1 : 0;
  const workRows = workIds.length
    ? await prisma.vod.findMany({
        where: { vodId: { in: workIds }, vodStatus: 1 },
        select: vodCardSelect(playlink),
      })
    : [];

  const workMap = new Map(workRows.map((v) => [v.vodId, v]));
  const works = workIds
    .map((wid) => workMap.get(wid))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  const profileFields = [
    { label: "性别", value: actor.actorSex || "未知" },
    { label: "地区", value: actor.actorArea || "未知" },
    { label: "生日", value: actor.actorBirthday || "未知" },
    { label: "星座", value: actor.actorStarsign || "未知" },
    { label: "身高", value: actor.actorHeight || "未知" },
    { label: "人气", value: fmtHits(actor.actorHits) },
    ...(actor.actorWeight ? [{ label: "体重", value: actor.actorWeight }] : []),
    ...(actor.actorBlood ? [{ label: "血型", value: actor.actorBlood }] : []),
    ...(actor.actorSchool ? [{ label: "院校", value: actor.actorSchool }] : []),
    ...(actor.actorWorks ? [{ label: "代表作", value: actor.actorWorks }] : []),
  ];

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "演员库", href: "/actor" },
          { label: actor.actorName, href: `/actor/${actor.actorId}` },
        ]}
      />

      <section className="mx-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start gap-5 sm:gap-7">
          <div className="relative aspect-[3/4] w-40 sm:w-48 shrink-0 overflow-hidden rounded-2xl border border-mx-border bg-mx-soft shadow-sm">
            <PosterImage
              src={actor.actorPic}
              alt={actor.actorName}
              className="h-full w-full object-cover object-top"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-mx-text">
                  {actor.actorName}
                </h1>
                {actor.actorEn ? (
                  <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-0.5 text-xs text-mx-muted">
                    {actor.actorEn}
                  </span>
                ) : null}
              </div>
              {actor.actorAlias ? (
                <p className="text-xs sm:text-sm text-mx-muted">别名：{actor.actorAlias}</p>
              ) : null}
              <p className="text-sm leading-relaxed text-mx-muted">
                {actor.actorBlurb || "暂无简介"}
              </p>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 rounded-xl border border-mx-border bg-mx-soft/60 p-4 text-xs sm:text-sm">
              {profileFields.map((field) => (
                <div key={field.label} className="min-w-0">
                  <dt className="text-mx-muted">{field.label}</dt>
                  <dd className="mt-0.5 truncate font-medium text-mx-text">{field.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {actor.actorContent?.trim() ? (
        <section className="mx-card p-5 sm:p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
            <MxIcon name="info" className="h-5 w-5 text-mx-accent" />
            <span>人物简介</span>
          </h2>
          <div
            className="space-y-3 text-sm sm:text-base leading-relaxed text-mx-text break-words [&_p]:leading-relaxed [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-xl [&_a]:text-mx-accent [&_a]:underline [&_a]:underline-offset-4"
            dangerouslySetInnerHTML={{ __html: safeHtml(actor.actorContent) }}
          />
        </section>
      ) : null}

      {roles.length > 0 ? (
        <section className="mx-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
              <MxIcon name="topic" className="h-5 w-5 text-mx-accent" />
              <span>饰演角色</span>
            </h2>
            <span className="text-xs text-mx-muted tabular-nums">{roles.length} 个角色</span>
          </div>
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {roles.map((r) => (
              <li key={r.roleId} className="list-none min-w-0">
                <Link
                  href={`/role/${r.roleId}`}
                  className="group flex items-center gap-3 rounded-xl border border-mx-border bg-mx-soft/60 p-2.5 transition-colors hover:border-mx-accent hover:bg-mx-soft focus-visible:outline-2 focus-visible:outline-mx-accent"
                >
                  <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg border border-mx-border bg-mx-surface">
                    <PosterImage
                      src={r.rolePic || actor.actorPic}
                      alt={r.roleName}
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-mx-text transition-colors group-hover:text-mx-accent">
                      {r.roleName}
                    </p>
                    <p className="truncate text-[11px] text-mx-muted">
                      {r.roleRemarks || `${fmtHits(r.roleHits)} 人气`}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg sm:text-xl font-bold text-mx-text">
            <MxIcon name="movie" className="h-5 w-5 text-mx-accent" />
            <span>参演作品</span>
          </h2>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-muted tabular-nums">
            {works.length} 部作品
          </span>
        </div>

        {works.length === 0 ? (
          <div className="mx-card py-10 px-4 text-center text-sm text-mx-muted">
            暂无关联参演作品
          </div>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {works.map((v, i) => (
              <VodCard key={v.vodId} vod={v} playlink={playlink} num={i + 1} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
