"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import MxIcon, { type MxIconName } from "./MxIcon";

export type MobileBottomNavType = {
  typeId: number;
  typeName: string;
  typeEn?: string;
};

export type MobileBottomNavProps = {
  types: MobileBottomNavType[];
  userStatus: number;
};

function resolveTypeIcon(typeName: string, typeEn?: string): MxIconName {
  const key = `${typeName} ${typeEn || ""}`.toLowerCase();
  if (key.includes("电影") || key.includes("movie") || key.includes("dianying")) return "movie";
  if (key.includes("剧") || key.includes("tv") || key.includes("lianxuju")) return "tv";
  if (key.includes("综艺") || key.includes("variety") || key.includes("zongyi")) return "variety";
  if (key.includes("动漫") || key.includes("anime") || key.includes("dongman")) return "anime";
  if (key.includes("体育") || key.includes("sports") || key.includes("tiyu")) return "sports";
  if (key.includes("资讯") || key.includes("新闻") || key.includes("news")) return "news";
  return "play";
}

/**
 * Fixed mobile bottom navigation bar shown below the `md` breakpoint.
 */
export default function MobileBottomNav({ types, userStatus }: MobileBottomNavProps) {
  const pathname = usePathname();
  const topTypes = types.slice(0, 4);
  const showUser = Number(userStatus) === 1;

  const items: { href: string; label: string; icon: MxIconName; active: boolean }[] = [
    {
      href: "/",
      label: "首页",
      icon: "home",
      active: pathname === "/",
    },
    ...topTypes.map((t) => ({
      href: `/vod/type/${t.typeId}`,
      label: t.typeName,
      icon: resolveTypeIcon(t.typeName, t.typeEn),
      active:
        pathname === `/vod/type/${t.typeId}` ||
        pathname.startsWith(`/vod/type/${t.typeId}/`) ||
        pathname === `/vod/show/${t.typeId}` ||
        pathname.startsWith(`/vod/show/${t.typeId}/`),
    })),
    showUser
      ? {
          href: "/user",
          label: "会员",
          icon: "user",
          active: pathname === "/user" || pathname.startsWith("/user/"),
        }
      : {
          href: "/vod/show",
          label: "片库",
          icon: "filter",
          active: pathname === "/vod/show",
        },
  ];

  return (
    <nav
      aria-label="移动端底部导航"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-mx-border bg-mx-surface/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-flow-col auto-cols-fr">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={[
                "relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] leading-tight transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mx-accent",
                item.active
                  ? "font-semibold text-mx-accent bg-mx-soft/70"
                  : "font-medium text-mx-muted hover:text-mx-text",
              ].join(" ")}
            >
              {item.active ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-mx-accent"
                />
              ) : null}
              <MxIcon name={item.icon} className="h-5 w-5" />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
