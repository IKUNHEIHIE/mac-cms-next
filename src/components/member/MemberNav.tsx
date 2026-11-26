"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import MxIcon, { type MxIconName } from "@/components/site/MxIcon";

const NAV_ITEMS: { href: string; label: string; icon: MxIconName }[] = [
  { href: "/user", label: "个人中心", icon: "user" },
  { href: "/user/info", label: "基本资料", icon: "info" },
  { href: "/user/favs", label: "我的收藏", icon: "heart" },
  { href: "/user/plays", label: "观看历史", icon: "clock" },
  { href: "/user/downs", label: "我的下载", icon: "download" },
  { href: "/user/popedom", label: "我的权限", icon: "check" },
];

/**
 * Responsive MXone member sidebar navigation with active `aria-current="page"` state.
 */
export default function MemberNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="会员中心导航">
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5 list-none m-0 p-0">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex min-h-10 items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent",
                  active
                    ? "border-mx-accent bg-mx-soft font-semibold text-mx-accent shadow-xs"
                    : "border-transparent font-medium text-mx-text hover:border-mx-border hover:bg-mx-soft/60 hover:text-mx-accent",
                ].join(" ")}
              >
                <MxIcon
                  name={item.icon}
                  className={[
                    "h-4 w-4 shrink-0",
                    active ? "text-mx-accent" : "text-mx-muted",
                  ].join(" ")}
                />
                <span className="truncate">{item.label}</span>
                {active ? (
                  <span
                    aria-hidden="true"
                    className="ml-auto hidden lg:inline-block h-1.5 w-1.5 rounded-full bg-mx-accent"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
