import test from "node:test";
import assert from "node:assert/strict";
import { isCopyrightBlocked } from "../src/lib/siteGuards";
import {
  DEFAULT_SHOW_FILTERS,
  buildShowTagHref,
  buildShowUrl,
  buildTypeFilterRedirect,
  normalizeVodSearchParams,
  parsePlotEpisodes,
  parsePositiveId,
  resolveShowFilterOptions,
  splitVodTags,
} from "../src/lib/vodShowQuery";

test("buildTypeFilterRedirect returns null when no filter params are present", () => {
  assert.equal(buildTypeFilterRedirect(1, {}), null);
  assert.equal(buildTypeFilterRedirect(1, { area: "", by: "   ", lang: undefined }), null);
  assert.equal(buildTypeFilterRedirect(1, { utm_source: "home", foo: "bar" }), null);
});

test("buildTypeFilterRedirect builds /vod/show/[id] URL when filter or page params exist", () => {
  assert.equal(
    buildTypeFilterRedirect(1, { area: "美国", by: "hits" }),
    "/vod/show/1?area=%E7%BE%8E%E5%9B%BD&by=hits",
  );
  assert.equal(buildTypeFilterRedirect(1, { page: "2" }), "/vod/show/1?page=2");
  assert.equal(
    buildTypeFilterRedirect(6, { lang: "普通话", letter: "a" }),
    "/vod/show/6?lang=%E6%99%AE%E9%80%9A%E8%AF%9D&letter=A",
  );
});

test("buildTypeFilterRedirect handles multi-value array params and rejects invalid page/typeId", () => {
  assert.equal(
    buildTypeFilterRedirect(2, { area: ["日本", "韩国"], lang: ["", "日语"] }),
    "/vod/show/2?area=%E6%97%A5%E6%9C%AC&lang=%E6%97%A5%E8%AF%AD",
  );
  assert.equal(buildTypeFilterRedirect(1, { area: ["", "   "] }), null);
  assert.equal(buildTypeFilterRedirect(1, { page: "0" }), null);
  assert.equal(buildTypeFilterRedirect(1, { page: "-2" }), null);
  assert.equal(buildTypeFilterRedirect(1, { page: "abc" }), null);
  assert.equal(buildTypeFilterRedirect(1, { page: "1.5" }), null);
  assert.equal(buildTypeFilterRedirect(0, { area: "美国" }), null);
  assert.equal(buildTypeFilterRedirect(Number.NaN, { area: "美国" }), null);
});

test("buildShowUrl toggles matching filter off, updates filter, and resets page", () => {
  assert.equal(
    buildShowUrl(1, { by: "hits", area: "日本" }, "area", "日本"),
    "/vod/show/1?by=hits",
  );
  assert.equal(buildShowUrl(1, { area: "日本" }, "area", "日本"), "/vod/show/1");
  assert.equal(
    buildShowUrl(1, { by: "hits", area: "日本", page: "3" }, "area", "美国"),
    "/vod/show/1?by=hits&area=%E7%BE%8E%E5%9B%BD",
  );
  assert.equal(
    buildShowUrl(1, { by: "hits", area: "日本", page: "2" }, "area", ""),
    "/vod/show/1?by=hits",
  );
  assert.equal(
    buildShowUrl(0, { lang: "粤语", foo: "ignored" }, "year", "2026"),
    "/vod/show?lang=%E7%B2%A4%E8%AF%AD&year=2026",
  );
});

test("parsePositiveId accepts positive integers and rejects non-numeric or non-positive IDs", () => {
  assert.equal(parsePositiveId("1"), 1);
  assert.equal(parsePositiveId("45"), 45);
  assert.equal(parsePositiveId(["", "42"]), 42);
  assert.equal(parsePositiveId("2147483647"), 2147483647);
  assert.equal(parsePositiveId("2147483648"), null);
  assert.equal(parsePositiveId("9999999999"), null);
  assert.equal(parsePositiveId("0"), null);
  assert.equal(parsePositiveId("-5"), null);
  assert.equal(parsePositiveId("1.5"), null);
  assert.equal(parsePositiveId("12abc"), null);
  assert.equal(parsePositiveId("abc"), null);
  assert.equal(parsePositiveId(""), null);
  assert.equal(parsePositiveId("1e2"), null);
});

test("resolveShowFilterOptions falls back from typeExtend to parentTypeExtend to production defaults", () => {
  const childExtend = JSON.stringify({ class: "动作,科幻", area: "", year: "", lang: "" });
  const parentExtend = JSON.stringify({ class: "剧情", area: "中国大陆,美国", year: "", lang: "" });

  const resolved = resolveShowFilterOptions(childExtend, parentExtend);
  assert.deepEqual(resolved.class, ["动作", "科幻"]);
  assert.deepEqual(resolved.area, ["中国大陆", "美国"]);
  assert.deepEqual(resolved.year, DEFAULT_SHOW_FILTERS.year);
  assert.deepEqual(resolved.lang, DEFAULT_SHOW_FILTERS.lang);
  assert.equal(resolved.letter.length, 26);
  assert.equal(resolved.letter[0], "A");
  assert.equal(resolved.letter[25], "Z");

  const emptyResolved = resolveShowFilterOptions('{"class":"","area":"","year":"","lang":""}', null);
  assert.deepEqual(emptyResolved.class, DEFAULT_SHOW_FILTERS.class);
  assert.deepEqual(emptyResolved.area, DEFAULT_SHOW_FILTERS.area);
  assert.deepEqual(emptyResolved.year, DEFAULT_SHOW_FILTERS.year);
  assert.deepEqual(emptyResolved.lang, DEFAULT_SHOW_FILTERS.lang);
});

test("isCopyrightBlocked enforces global site flag and per-vod copyright lock", () => {
  assert.equal(isCopyrightBlocked({ copyright_status: 1 }, { vodCopyright: 0 }), true);
  assert.equal(isCopyrightBlocked({ copyright_status: 0 }, { vodCopyright: 1 }), true);
  assert.equal(isCopyrightBlocked({ copyright_status: 0 }, { vodCopyright: 0 }), false);
  assert.equal(isCopyrightBlocked({ copyright_status: 0 }, { vodCopyright: null }), false);
});

test("splitVodTags and buildShowTagHref normalize metadata tags into /vod/show/[id] links", () => {
  assert.deepEqual(splitVodTags("剧情, 动作/科幻 动作，悬疑", 3), ["剧情", "动作", "科幻"]);
  assert.deepEqual(splitVodTags("", 3), []);
  assert.equal(buildShowTagHref(6, "class", "动作"), "/vod/show/6?class=%E5%8A%A8%E4%BD%9C");
  assert.equal(buildShowTagHref(0, "year", "2026"), "/vod/show?year=2026");
});

test("parsePlotEpisodes handles $$$ and newline separators cleanly", () => {
  assert.deepEqual(parsePlotEpisodes("第1集$$$第2集", "简介A\n第二行$$$简介B"), [
    { name: "第1集", detail: "简介A\n第二行" },
    { name: "第2集", detail: "简介B" },
  ]);
  assert.deepEqual(parsePlotEpisodes("第1集\n第2集", "内容1"), [
    { name: "第1集", detail: "内容1" },
    { name: "第2集", detail: "暂无剧情介绍" },
  ]);
  assert.deepEqual(parsePlotEpisodes("", ""), []);
});

test("normalizeVodSearchParams safely collapses repeated array query params and empty values", () => {
  assert.deepEqual(
    normalizeVodSearchParams({
      wd: ["  ", "流浪地球"],
      class: ["科幻", "动作"],
      area: ["中国大陆", "香港"],
      year: ["2023", "2024"],
      page: ["3", "4"],
    }),
    {
      wd: "流浪地球",
      klass: "科幻",
      area: "中国大陆",
      year: "2023",
      page: 3,
    },
  );

  assert.deepEqual(
    normalizeVodSearchParams({
      wd: ["", "   "],
      class: "",
      area: undefined,
      year: "  ",
      page: ["abc"],
    }),
    {
      wd: "",
      klass: undefined,
      area: undefined,
      year: undefined,
      page: 1,
    },
  );
});
