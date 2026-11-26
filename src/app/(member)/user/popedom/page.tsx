import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import MemberPage from "@/components/member/MemberPage";
import MxIcon from "@/components/site/MxIcon";
import { prisma } from "@/lib/db";
import {
  formatMemberExpiry,
  isCategoryAllowed,
  parseGroupId,
  parseGroupPermissions,
} from "@/lib/memberCenter";
import { currentUser } from "@/lib/user";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "我的权限" };

export default async function PopedomPage() {
  const user = await currentUser();
  if (!user) redirect("/user/login");

  const gid = parseGroupId(user.groupId);
  const [group, types] = await Promise.all([
    prisma.group.findFirst({ where: { groupId: gid } }),
    prisma.type.findMany({ where: { typeMid: 1, typePid: 0 }, orderBy: { typeSort: "asc" } }),
  ]);

  const allowedIds = parseGroupPermissions(group?.groupType);
  const expiry = formatMemberExpiry(user.groupId, user.userEndTime);
  const accessibleCount = types.filter((t) => isCategoryAllowed(t.typeId, allowedIds)).length;

  return (
    <MemberPage
      title="我的权限"
      subtitle="查看当前所属会员组及各影视频道的访问权限说明"
      action={
        <Link
          href="/user"
          className="mx-pill min-h-9 px-3.5 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          返回概览
        </Link>
      }
    >
      <section
        aria-labelledby="group-permission-summary"
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-mx-border bg-mx-soft/45 px-4 py-3.5"
      >
        <div className="space-y-0.5">
          <h2 id="group-permission-summary" className="text-base sm:text-lg font-bold text-mx-text">
            {group?.groupName || "默认会员"}
          </h2>
          <p className="text-xs sm:text-sm text-mx-muted">
            当前已开放 {accessibleCount} / {types.length} 个主分类频道，会员期限：{expiry.label}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-mx-border bg-mx-surface px-3 py-1 text-xs font-semibold text-mx-accent">
          <MxIcon name="check" className="h-3.5 w-3.5" />
          <span>{allowedIds.length === 0 ? "全部分类可访问" : "按分组授权访问"}</span>
        </span>
      </section>

      <section aria-labelledby="category-permission-table-heading" className="space-y-3">
        <h2
          id="category-permission-table-heading"
          className="text-sm sm:text-base font-bold text-mx-text"
        >
          分类访问权限明细
        </h2>

        {types.length === 0 ? (
          <div className="rounded-xl border border-dashed border-mx-border bg-mx-soft/35 px-4 py-10 text-center text-sm text-mx-muted">
            暂无可展示的视频分类配置
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-mx-border">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">当前会员组影视分类访问权限表</caption>
              <thead className="border-b border-mx-border bg-mx-soft/70 text-xs font-semibold text-mx-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    分类名称
                  </th>
                  <th scope="col" className="px-4 py-3">
                    访问权限
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    频道入口
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mx-border bg-mx-surface">
                {types.map((t) => {
                  const allowed = isCategoryAllowed(t.typeId, allowedIds);
                  return (
                    <tr key={t.typeId} className="transition-colors hover:bg-mx-soft/35">
                      <td className="px-4 py-3 font-medium text-mx-text">
                        {t.typeName}
                      </td>
                      <td className="px-4 py-3">
                        {allowed ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                            <MxIcon name="check" className="h-3 w-3" />
                            <span>可访问</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-soft px-2.5 py-0.5 text-xs font-medium text-mx-muted">
                            <MxIcon name="close" className="h-3 w-3" />
                            <span>不可访问</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {allowed ? (
                          <Link
                            href={`/vod/show/${t.typeId}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-mx-accent hover:text-mx-accent-hover transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
                          >
                            <span>浏览频道</span>
                            <MxIcon name="chevronRight" className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <span className="text-xs text-mx-muted">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </MemberPage>
  );
}
