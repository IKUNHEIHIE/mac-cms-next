import { NextResponse } from "next/server";
import { getSettings, type SiteConfig } from "./settings";

export type GuardResult = { ok: true } | { ok: false; status: number; msg: string };

const FEATURE_GUARDS: Record<
  "user" | "gbook" | "comment",
  { key: "user_status" | "gbook_status" | "comment_status"; msg: string }
> = {
  user: { key: "user_status", msg: "会员功能已关闭" },
  gbook: { key: "gbook_status", msg: "留言功能已关闭" },
  comment: { key: "comment_status", msg: "评论功能已关闭" },
};

/** Evaluate global site maintenance and feature-level operational flags. */
export function checkSiteFlags(
  site: Pick<SiteConfig, "site_status" | "user_status" | "gbook_status" | "comment_status">,
  feature: "site" | "user" | "gbook" | "comment",
): GuardResult {
  if (Number(site.site_status) !== 1) {
    return { ok: false, status: 503, msg: "站点维护中，暂不开放" };
  }
  if (feature !== "site") {
    const rule = FEATURE_GUARDS[feature];
    if (Number(site[rule.key]) !== 1) {
      return { ok: false, status: 403, msg: rule.msg };
    }
  }
  return { ok: true };
}

/** Return true when global copyright blocking or per-video copyright lock is active. */
export function isCopyrightBlocked(
  site: Pick<SiteConfig, "copyright_status">,
  vod: { vodCopyright?: number | null },
): boolean {
  return Number(site.copyright_status) === 1 || Number(vod.vodCopyright) === 1;
}

/** Return a NextResponse error if site maintenance or the requested feature is disabled. */
export async function assertFeatureEnabled(
  feature: "user" | "gbook" | "comment",
): Promise<NextResponse | null> {
  const { site } = await getSettings();
  const check = checkSiteFlags(site, feature);
  return check.ok ? null : NextResponse.json({ code: 0, msg: check.msg }, { status: check.status });
}
