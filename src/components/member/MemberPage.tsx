import Link from "next/link";
import { redirect } from "next/navigation";
import MxIcon from "@/components/site/MxIcon";
import { prisma } from "@/lib/db";
import { formatMemberExpiry, parseGroupId } from "@/lib/memberCenter";
import { currentUser } from "@/lib/user";
import LogoutButton from "./LogoutButton";
import MemberAvatar from "./MemberAvatar";
import MemberNav from "./MemberNav";

/**
 * MXone two-column responsive shell for authenticated member routes.
 */
export default async function MemberPage({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const user = await currentUser();
  if (!user) redirect("/user/login");

  const gid = parseGroupId(user.groupId);
  const group = await prisma.group.findFirst({ where: { groupId: gid } });
  const displayName = user.userNickName?.trim() || user.userName;
  const expiry = formatMemberExpiry(user.groupId, user.userEndTime);

  return (
    <div className="mx-container py-5 sm:py-8 space-y-5">
      <nav aria-label="面包屑导航" className="flex items-center gap-2 text-xs sm:text-sm text-mx-muted">
        <Link
          href="/"
          className="inline-flex items-center gap-1 hover:text-mx-accent transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          <MxIcon name="home" className="h-3.5 w-3.5" />
          <span>首页</span>
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href="/user"
          className="hover:text-mx-accent transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          会员中心
        </Link>
        {title !== "个人中心" ? (
          <>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-mx-text">{title}</span>
          </>
        ) : null}
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-5 sm:gap-6 items-start">
        <aside aria-label="会员侧栏" className="space-y-4 lg:sticky lg:top-22">
          <div className="mx-card p-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <MemberAvatar
                src={user.userPortrait}
                name={displayName}
                className="h-12 w-12 text-base"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-bold text-mx-text">{displayName}</p>
                <p className="truncate text-xs text-mx-muted">@{user.userName}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-mx-border pt-3.5 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full border border-mx-border bg-mx-soft px-2.5 py-0.5 font-semibold text-mx-accent">
                <MxIcon name="user" className="h-3 w-3" />
                <span>{group?.groupName || "默认会员"}</span>
              </span>
              <span className="inline-flex items-center rounded-full border border-mx-border bg-mx-surface px-2.5 py-0.5 font-medium text-mx-muted">
                {expiry.label}
              </span>
            </div>
          </div>

          <div className="mx-card p-3.5 space-y-3">
            <MemberNav />
            <div className="border-t border-mx-border pt-3">
              <LogoutButton />
            </div>
          </div>
        </aside>

        <section className="mx-card p-5 sm:p-6 lg:p-7 min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mx-border pb-4">
            <div className="space-y-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-mx-text">
                {title}
              </h1>
              {subtitle ? (
                <p className="text-xs sm:text-sm text-mx-muted">{subtitle}</p>
              ) : null}
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
          </div>

          {children}
        </section>
      </div>
    </div>
  );
}
