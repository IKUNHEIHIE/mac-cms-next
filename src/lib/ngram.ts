/**
 * Pure CJK + ASCII 2-gram packer and multi-value tag extractor used by
 * `mac_vod_ngram` (inverted search index) and `mac_vod_tag` (filter index).
 *
 * Every Unicode code point fits in 21 bits (0..0x10FFFF), so any 2-character
 * bigram packs losslessly into a single 42-bit safe JS integer (< 2^53) stored
 * in MariaDB/MySQL `BIGINT UNSIGNED`:
 *   gram = cp1 * 2_097_152 + cp2
 * This eliminates collation overhead, BigInt heap allocations, and hash collisions.
 */

const TOKEN_RUN_RE = /[\p{L}\p{N}]+/gu;
const TAG_SPLIT_RE = /[,，/\s|]+/;
const SHIFT_21 = 2_097_152; // 2^21

export const TAG_KIND = {
  class: 1,
  area: 2,
  lang: 3,
} as const;

export type TagKind = (typeof TAG_KIND)[keyof typeof TAG_KIND];

export function normalizeText(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.normalize("NFKC").toLowerCase().trim();
}

export function packBigram(cp1: number, cp2: number): number {
  return cp1 * SHIFT_21 + cp2;
}

/**
 * Extract unique packed 2-gram codes from a single text fragment in order.
 */
export function extractBigramCodes(raw: string | null | undefined, maxCount = 64): number[] {
  const norm = normalizeText(raw);
  if (!norm || maxCount <= 0) return [];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const match of norm.matchAll(TOKEN_RUN_RE)) {
    const chars = Array.from(match[0]);
    if (chars.length < 2) continue;
    for (let i = 0; i < chars.length - 1; i++) {
      const cp1 = chars[i].codePointAt(0);
      const cp2 = chars[i + 1].codePointAt(0);
      if (cp1 === undefined || cp2 === undefined) continue;
      const code = packBigram(cp1, cp2);
      if (seen.has(code)) continue;
      seen.add(code);
      out.push(code);
      if (out.length >= maxCount) return out;
    }
  }
  return out;
}

/**
 * Extract unique packed 2-gram codes for a VOD row in field priority order:
 * title -> subtitle -> top actors -> top directors.
 */
export function extractVodBigrams(
  vod: {
    vodName?: string | null;
    vodSub?: string | null;
    vodActor?: string | null;
    vodDirector?: string | null;
  },
  maxCount = 32,
): number[] {
  const segments = [
    vod.vodName || "",
    (vod.vodSub || "").slice(0, 40),
    (vod.vodActor || "").slice(0, 48),
    (vod.vodDirector || "").slice(0, 24),
  ];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const seg of segments) {
    if (!seg) continue;
    const codes = extractBigramCodes(seg, maxCount - out.length);
    for (const c of codes) {
      if (seen.has(c)) continue;
      seen.add(c);
      out.push(c);
      if (out.length >= maxCount) return out;
    }
  }
  return out;
}

/**
 * Extract normalized filter tags for a VOD (`class`, `area`, `lang`).
 */
export function extractVodTags(vod: {
  vodClass?: string | null;
  vodArea?: string | null;
  vodLang?: string | null;
}): { kind: TagKind; tag: string }[] {
  const rows: { kind: TagKind; tag: string }[] = [];
  const pushField = (raw: string | null | undefined, kind: TagKind, limit: number) => {
    if (!raw) return;
    const seen = new Set<string>();
    for (const part of raw.split(TAG_SPLIT_RE)) {
      const tag = part.trim().slice(0, 32);
      if (!tag) continue;
      const key = normalizeText(tag);
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({ kind, tag });
      if (seen.size >= limit) break;
    }
  };
  pushField(vod.vodClass, TAG_KIND.class, 8);
  pushField(vod.vodArea, TAG_KIND.area, 4);
  pushField(vod.vodLang, TAG_KIND.lang, 4);
  return rows;
}
