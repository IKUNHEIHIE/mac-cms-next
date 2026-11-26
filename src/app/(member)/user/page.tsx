import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import MemberPage from "@/components/member/MemberPage";
import MxIcon, { type MxIconName } from "@/components/site/MxIcon";
import { prisma } from "@/lib/db";
import { fmtTime } from "@/lib/maccms";
import { formatMemberExpiry, parseGroupId } from "@/lib/memberCenter";
import { currentUser } from "@/lib/user";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "个人中心" };

export default async function UserIndexPage() {
  const user = await currentUser();
  if (!user) redirect("/user/login");

  const gid = parseGroupId(user.groupId);
  const [group, favs, plays, downloads] = await Promise.all([
    prisma.group.findFirst({ where: { groupId: gid } }),
    prisma.ulog.count({ where: { userId: user.userId, ulogType: 1 } }),
    prisma.ulog.count({ where: { userId: user.userId, ulogType: 4 } }),
    prisma.ulog.count({ where: { userId: user.userId, ulogType: 3 } }),
  ]);

  const expiry = formatMemberExpiry(user.groupId, user.userEndTime);

  const stats: { href: string; label: string; count: number; icon: MxIconName }[] = [
    { href: "/user/favs", label: "我的收藏", count: favs, icon: "heart" },
    { href: "/user/plays", label: "观看历史", count: plays, icon: "clock" },
    { href: "/user/downs", label: "下载记录", count: downloads, icon: "download" },
  ];

  const profileRows: { label: string; value: string }[] = [
    { label: "登录账号", value: user.userName },
    { label: "显示昵称", value: user.userNickName || "未设置" },
    { label: "所属会员组", value: group?.groupName || "默认会员" },
    { label: "会员期限", value: expiry.label },
    { label: "电子邮箱", value: user.userEmail || "未填写" },
    { label: "联系 QQ", value: user.userQq || "未填写" },
    { label: "手机号码", value: user.userPhone || "未填写" },
    { label: "登录次数", value: `${user.userLoginNum} 次` },
    { label: "注册时间", value: fmtTime(user.userRegTime, true) },
    { label: "上次登录", value: fmtTime(user.userLastLoginTime, true) },
  ];

  return (
    <MemberPage
      title="个人中心"
      subtitle="查看您的账户概览、收藏与观影记录统计"
      action={
        <Link
          href="/user/info"
          className="mx-pill min-h-9 px-3.5 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          编辑资料
        </Link>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {stats.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center justify-between gap-3 rounded-xl border border-mx-border bg-mx-soft/65 p-4 transition-colors hover:border-mx-accent hover:bg-mx-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <div className="space-y-1">
              <p className="text-xs font-medium text-mx-muted group-hover:text-mx-accent transition-colors">
                {item.label}
              </p>
              <p className="text-2xl font-bold tabular-nums text-mx-text">
                {item.count}
              </p>
            </div>
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-mx-border bg-mx-surface text-mx-accent transition-colors group-hover:border-mx-accent/50">
              <MxIcon name={item.icon} className="h-5 w-5" />
            </span>
          </Link>
        ))}
      </div>

      <section aria-labelledby="account-overview-heading" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="account-overview-heading" className="text-base sm:text-lg font-bold text-mx-text">
            账户资料
          </h2>
          <Link
            href="/user/popedom"
            className="text-xs font-medium text-mx-accent hover:text-mx-accent-hover transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            查看分类访问权限 →
          </Link>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {profileRows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-mx-border bg-mx-soft/35 px-4 py-3 text-sm"
            >
              <dt className="shrink-0 text-mx-muted">{row.label}</dt>
              <dd className="min-w-0 truncate font-medium text-mx-text text-right">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </MemberPage>
  );
}
