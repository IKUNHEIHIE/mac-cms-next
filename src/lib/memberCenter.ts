import { parseInt32Id } from "./auxContent";
import { fmtTime, parsePlaySources, safeHref, type VodLike } from "./maccms";
import { firstQueryValue } from "./vodShowQuery";

const AUTH_LOOP_PATHS = new Set(["/user/login", "/user/reg", "/user/findpass"]);
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type MemberFormFieldRule = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  patternMessage?: string;
  matchField?: string;
  matchMessage?: string;
};

/**
 * Validate a post-auth redirect target so it is strictly a safe same-origin
 * relative path (`/...`) and never triggers open redirects or auth loops.
 */
export function safeMemberRedirect(
  raw: string | string[] | undefined,
  fallback = "/user",
): string {
  const candidate = firstQueryValue(raw);
  if (!candidate) return fallback;
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  if (candidate.includes("\\") || CONTROL_CHAR_RE.test(candidate)) return fallback;

  try {
    const parsed = new URL(candidate, "http://localhost");
    if (parsed.origin !== "http://localhost") return fallback;
    const normalizedPath = parsed.pathname.replace(/\/+$/, "") || "/";
    if (AUTH_LOOP_PATHS.has(normalizedPath)) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/** Resolve `?redirect=` or `?next=` search params into a safe relative destination. */
export function resolveMemberRedirect(
  sp: { redirect?: string | string[]; next?: string | string[] },
  fallback = "/user",
): string {
  return (
    safeMemberRedirect(sp.redirect, "") ||
    safeMemberRedirect(sp.next, "") ||
    fallback
  );
}

/** Build an auth navigation link that preserves non-default safe redirect targets. */
export function buildAuthHref(
  target: "/user/login" | "/user/reg" | "/user/findpass",
  redirectPath: string,
): string {
  const safe = safeMemberRedirect(redirectPath, "");
  if (!safe || safe === "/user") return target;
  return `${target}?redirect=${encodeURIComponent(safe)}`;
}

/** Extract the primary positive numeric group ID from a user's `groupId` field. */
export function parseGroupId(rawGroupId: string | number | null | undefined): number {
  const first = String(rawGroupId ?? "2").split(",")[0]?.trim();
  const parsed = Number(first);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 2;
}

/** Format user group membership validity without payment or points messaging. */
export function formatMemberExpiry(
  groupId: string | number | null | undefined,
  userEndTime: number | null | undefined,
): { active: boolean; label: string } {
  if (parseGroupId(groupId) < 3) {
    return { active: true, label: "永久有效" };
  }
  const ts = Number(userEndTime) || 0;
  if (ts > 0) {
    return { active: true, label: fmtTime(ts) };
  }
  return { active: false, label: "未开通" };
}

/** Parse comma-separated `groupType` IDs into deduplicated positive Int32 IDs. */
export function parseGroupPermissions(groupType: string | null | undefined): number[] {
  if (!groupType) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const part of groupType.split(",")) {
    const id = parseInt32Id(part);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Return true when a category is accessible for the given group permission IDs. */
export function isCategoryAllowed(
  typeId: number,
  allowedIds: readonly number[],
): boolean {
  return allowedIds.length === 0 || allowedIds.includes(typeId);
}

/** Sanitize user-entered avatar portrait URLs to relative or http(s) URLs only. */
export function sanitizePortraitUrl(raw: string | null | undefined): string {
  const safe = safeHref(raw, "");
  return safe && safe !== "#" ? safe : "";
}

/** Resolve source & episode label for a playback log entry with a clean fallback. */
export function resolvePlayProgressLabel(
  vod: Partial<Pick<VodLike, "vodPlayFrom" | "vodPlayUrl">>,
  sid: number,
  nid: number,
  playerLabels?: Record<string, string>,
): string {
  const safeNid = nid > 0 ? nid : 1;
  const sources = parsePlaySources(
    { vodPlayFrom: vod.vodPlayFrom, vodPlayUrl: vod.vodPlayUrl },
    playerLabels,
  );
  const source = sources.find((s) => s.sid === sid) ?? sources[0];
  const episode = source?.urls.find((u) => u.nid === safeNid);
  if (source && episode) {
    return `${source.show} · ${episode.name}`;
  }
  return `第 ${safeNid} 集`;
}

/** Validate a single form field value according to rule constraints and cross-field match. */
export function validateFormFieldValue(
  field: MemberFormFieldRule,
  value: string,
  allValues: Record<string, string>,
): string {
  const trimmed = value.trim();
  const isPassword = field.type === "password";
  const effectiveValue = isPassword ? value : trimmed;

  if (field.required && !effectiveValue) {
    return `请输入${field.label}`;
  }
  if (!effectiveValue) {
    return "";
  }
  if (field.minLength && effectiveValue.length < field.minLength) {
    return `${field.label}至少需要 ${field.minLength} 位字符`;
  }
  if (field.maxLength && effectiveValue.length > field.maxLength) {
    return `${field.label}不能超过 ${field.maxLength} 个字符`;
  }
  if (field.type === "email" && !EMAIL_RE.test(trimmed)) {
    return "请输入正确的邮箱格式";
  }
  if (field.pattern) {
    try {
      const re = new RegExp(`^(?:${field.pattern})$`, "u");
      if (!re.test(effectiveValue)) {
        return field.patternMessage || `${field.label}格式不正确`;
      }
    } catch {
      // Ignore malformed pattern strings rather than throwing during input validation
    }
  }
  if (field.matchField && effectiveValue !== (allValues[field.matchField] ?? "")) {
    return field.matchMessage || `两次输入的${field.label}不一致`;
  }
  return "";
}
