import { cache } from "react";
import { prisma } from "./db";
import { CACHE_KEYS, bumpPublicCacheVersion, cacheDel, cacheGetOrSet, cacheSet } from "./redis";
import { ADMIN_PATH_DEFAULT, normalizeAdminPath } from "./adminPath";

export type SiteConfig = {
  site_name: string;
  site_url: string;
  site_keywords: string;
  site_description: string;
  site_email: string;
  site_qq: string;
  site_icp: string;
  site_tj: string;
  search_hot: string;
  site_status: number;
  comment_status: number;
  gbook_status: number;
  user_status: number;
  copyright_status: number;
  copyright_notice: string;
  adminPath: string;
};

export type ThemeMode = "sky" | "dark";

export type ThemeConfig = {
  name: string;
  defaultMode: ThemeMode;
  logoLight: string;
  logoDark: string;
  banner: number;
  slideLevel: number;
  slideNum: number;
  hotTitle: string;
  hotNum: number;
  homeNum: number;
  navIds: number[];
  categoryHomeIds: number[];
  articleTypeId: number;
  yugaoTypeId: number;
  playlink: number;
  playAd: number;
  comments: number;
  showTodayCount: number;
  showRankSide: number;
  showTopicHome: number;
  showArtHome: number;
  showYugao: number;
  showNewTabs: number;
  showMobileBottomNav: number;
  popupNotice: number;
  footText: string;
  notice: string;
  playTips: string;
  kfQq: string;
  // Legacy properties retained temporarily for untouched callers until Task 10 cleanup
  color: string;
  bannerMode?: "small" | "big";
  darkMode?: boolean;
  logoB?: string;
  logoW?: string;
};

export type Settings = { site: SiteConfig; theme: ThemeConfig };

export const defaultSettings: Settings = {
  site: {
    site_name: "影视",
    site_url: "http://localhost:3000",
    site_keywords: "影视,电影,电视剧,综艺,动漫,在线观看",
    site_description: "提供最新最快的影视资源在线观看",
    site_email: "admin@example.com",
    site_qq: "123456",
    site_icp: "",
    site_tj: "",
    search_hot: "黄蜂,好搭档,黑帮恋事多,热播剧,动漫",
    site_status: 1,
    comment_status: 1,
    gbook_status: 1,
    user_status: 1,
    copyright_status: 0,
    copyright_notice: "该视频由于版权限制，暂不提供播放。",
    adminPath: ADMIN_PATH_DEFAULT,
  },
  theme: {
    name: "mxone",
    defaultMode: "sky",
    logoLight: "/theme/mxone/logo-light.svg",
    logoDark: "/theme/mxone/logo-dark.svg",
    banner: 1,
    slideLevel: 9,
    slideNum: 6,
    hotTitle: "热播推荐",
    hotNum: 12,
    homeNum: 12,
    navIds: [1, 2, 3, 4, 36],
    categoryHomeIds: [1, 2, 3, 4],
    articleTypeId: 5,
    yugaoTypeId: 45,
    playlink: 0,
    playAd: 1,
    comments: 1,
    showTodayCount: 1,
    showRankSide: 1,
    showTopicHome: 1,
    showArtHome: 1,
    showYugao: 1,
    showNewTabs: 1,
    showMobileBottomNav: 1,
    popupNotice: 1,
    footText: "本站所有资源均收集于互联网，仅供学习交流使用。",
    notice: "欢迎访问本站，资源每日更新，请收藏本站域名。",
    playTips: "如遇视频无法播放或卡顿，请尝试切换播放线路，勿轻信视频内广告。",
    kfQq: "",
    color: "default",
    bannerMode: "small",
    darkMode: false,
    logoB: "/theme/mxone/logo-light.svg",
    logoW: "/theme/mxone/logo-dark.svg",
  },
};

function isLegacyConchAsset(path: string | undefined): boolean {
  return Boolean(path && path.includes("/theme/conch/"));
}

function pickLogoPath(primary: string | undefined, legacy: string | undefined, fallback: string): string {
  const first = primary?.trim();
  if (first && !isLegacyConchAsset(first)) return first;
  const second = legacy?.trim();
  if (second && !isLegacyConchAsset(second)) return second;
  return fallback;
}

export function normalizeThemeConfig(
  raw?: Partial<ThemeConfig> & { logoB?: string; logoW?: string; darkMode?: boolean },
): ThemeConfig {
  const base = defaultSettings.theme;
  const merged = { ...base, ...(raw || {}) };
  const name = !raw?.name || raw.name === "conch" ? "mxone" : raw.name;
  const defaultMode: ThemeMode =
    raw?.defaultMode === "sky" || raw?.defaultMode === "dark"
      ? raw.defaultMode
      : typeof raw?.darkMode === "boolean"
        ? raw.darkMode
          ? "dark"
          : "sky"
        : base.defaultMode;
  const logoLight = pickLogoPath(raw?.logoLight, raw?.logoB, base.logoLight);
  const logoDark = pickLogoPath(raw?.logoDark, raw?.logoW, base.logoDark);

  return {
    ...merged,
    name,
    defaultMode,
    logoLight,
    logoDark,
    navIds: Array.isArray(merged.navIds) ? merged.navIds : base.navIds,
    categoryHomeIds: Array.isArray(merged.categoryHomeIds) ? merged.categoryHomeIds : base.categoryHomeIds,
    color: typeof raw?.color === "string" && raw.color ? raw.color : base.color,
    bannerMode: raw?.bannerMode === "big" ? "big" : "small",
    darkMode: defaultMode === "dark",
    logoB: logoLight,
    logoW: logoDark,
  };
}

function merge<T extends object>(base: T, patch: Partial<T> | undefined): T {
  return { ...base, ...(patch || {}) };
}

async function loadSettings(): Promise<Settings> {
  const raw = await cacheGetOrSet<Settings | null>(
    CACHE_KEYS.settings,
    3600,
    async () => {
      try {
        const rows = await prisma.setting.findMany();
        const map = new Map(rows.map((r) => [r.key, r.value]));
        const site = map.get("site") ? JSON.parse(map.get("site")!) : undefined;
        const theme = map.get("theme") ? JSON.parse(map.get("theme")!) : undefined;
        const result = {
          site: merge(defaultSettings.site, site),
          theme: normalizeThemeConfig(theme),
        };
        result.site.adminPath = normalizeAdminPath(result.site.adminPath);
        await cacheSet(CACHE_KEYS.adminPath, result.site.adminPath, 31536000);
        return result;
      } catch {
        return null;
      }
    },
    { l1TtlMs: 5000 },
  );
  if (raw?.site && raw.theme) {
    const result = {
      site: merge(defaultSettings.site, raw.site),
      theme: normalizeThemeConfig(raw.theme),
    };
    result.site.adminPath = normalizeAdminPath(result.site.adminPath);
    return result;
  }
  return defaultSettings;
}

export const getSettings = cache(loadSettings);

export async function saveSetting(key: "site" | "theme", value: Record<string, unknown>) {
  const current = await getSettings();
  const next =
    key === "site"
      ? merge(current.site, value as Partial<SiteConfig>)
      : normalizeThemeConfig({ ...current.theme, ...(value as Partial<ThemeConfig>) });
  if (key === "site") (next as SiteConfig).adminPath = normalizeAdminPath((next as SiteConfig).adminPath);
  const adminPath = key === "site" ? (next as SiteConfig).adminPath : current.site.adminPath;
  await prisma.setting.upsert({
    where: { key },
    update: { value: JSON.stringify(next) },
    create: { key, value: JSON.stringify(next) },
  });
  await Promise.all([
    cacheDel(CACHE_KEYS.settings, CACHE_KEYS.navTypes, CACHE_KEYS.allTypes),
    cacheSet(CACHE_KEYS.adminPath, adminPath, 31536000),
    bumpPublicCacheVersion(),
  ]);
  return next;
}