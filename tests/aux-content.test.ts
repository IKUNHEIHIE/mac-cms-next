import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_INT32,
  RANK_PERIOD_TABS,
  buildGbookReportPrefill,
  buildRankHref,
  formatWebsiteHost,
  normalizeRankPeriod,
  parseInt32Id,
  parseMangaChapters,
  parsePageQuery,
  parseTopicRelIds,
} from "../src/lib/auxContent";

test("parseInt32Id enforces positive 32-bit integer range", () => {
  assert.equal(parseInt32Id("1"), 1);
  assert.equal(parseInt32Id(String(MAX_INT32)), MAX_INT32);
  assert.equal(parseInt32Id(["42", "99"]), 42);
  assert.equal(parseInt32Id(String(MAX_INT32 + 1)), null);
  assert.equal(parseInt32Id("9999999999999"), null);
  assert.equal(parseInt32Id("0"), null);
  assert.equal(parseInt32Id("-10"), null);
  assert.equal(parseInt32Id("12abc"), null);
  assert.equal(parseInt32Id(undefined), null);
});

test("parsePageQuery safely handles repeated arrays, invalid values, and bounds", () => {
  assert.equal(parsePageQuery(undefined), 1);
  assert.equal(parsePageQuery(["2", "5"]), 2);
  assert.equal(parsePageQuery(["", " 3 "]), 3);
  assert.equal(parsePageQuery(["abc", "2"]), 1);
  assert.equal(parsePageQuery("0"), 1);
  assert.equal(parsePageQuery("-3"), 1);
  assert.equal(parsePageQuery("999999999"), 100000);
  assert.equal(parsePageQuery("9999999999999"), 1);
});

test("parseTopicRelIds parses valid Int32 IDs, deduplicates, and preserves order", () => {
  assert.deepEqual(parseTopicRelIds("12, 5, 12, abc, 0, -1, 9999999999999, 8"), [12, 5, 8]);
  assert.deepEqual(parseTopicRelIds("3，7 9"), [3, 7, 9]);
  assert.deepEqual(parseTopicRelIds("", 10), []);
  assert.deepEqual(parseTopicRelIds(null), []);
  assert.deepEqual(parseTopicRelIds("1,2,3,4", 2), [1, 2]);
});

test("parseMangaChapters sanitizes chapter URLs and flags invalid/javascript links", () => {
  const groups = parseMangaChapters(
    "第1话$https://cdn.example.com/ch1#第2话$javascript:alert(1)#第3话$/read/3#第4话$data:text/html,hi#第5话$",
    "正篇线路",
  );
  assert.equal(groups.length, 1);
  assert.equal(groups[0].group, "正篇线路");
  assert.deepEqual(groups[0].chapters, [
    { name: "第1话", url: "https://cdn.example.com/ch1", valid: true },
    { name: "第2话", url: "", valid: false },
    { name: "第3话", url: "/read/3", valid: true },
    { name: "第4话", url: "", valid: false },
    { name: "第5话", url: "", valid: false },
  ]);

  const multi = parseMangaChapters(
    "第1话$https://a.example/1$$$第1话$https://b.example/1",
    "主线$$$备线",
  );
  assert.equal(multi.length, 2);
  assert.equal(multi[0].group, "主线");
  assert.equal(multi[1].group, "备线");
  assert.equal(multi[1].chapters[0].url, "https://b.example/1");

  assert.deepEqual(parseMangaChapters(""), []);
});

test("formatWebsiteHost extracts safe hostname or internal path and rejects unsafe URLs", () => {
  assert.equal(formatWebsiteHost("https://movie.example.com/path?a=1"), "movie.example.com");
  assert.equal(formatWebsiteHost("http://example.org:8080/"), "example.org");
  assert.equal(formatWebsiteHost("/vod/show"), "/vod/show");
  assert.equal(formatWebsiteHost("javascript:alert(1)"), "");
  assert.equal(formatWebsiteHost("//evil.example"), "");
  assert.equal(formatWebsiteHost(""), "");
});

test("normalizeRankPeriod and buildRankHref normalize query combinations cleanly", () => {
  assert.equal(RANK_PERIOD_TABS.length, 4);
  assert.equal(normalizeRankPeriod(["week", "day"]).key, "week");
  assert.equal(normalizeRankPeriod(["", "month"]).key, "month");
  assert.equal(normalizeRankPeriod("invalid").key, "all");
  assert.equal(normalizeRankPeriod(undefined).field, "vodHits");

  assert.equal(buildRankHref(0, "all"), "/label/rank");
  assert.equal(buildRankHref(0, "week"), "/label/rank?by=week");
  assert.equal(buildRankHref(1, "all"), "/label/rank?type=1");
  assert.equal(buildRankHref(2, "month"), "/label/rank?by=month&type=2");
});

test("buildGbookReportPrefill safely formats report text for scalar and array params", () => {
  assert.equal(buildGbookReportPrefill(undefined), "");
  assert.equal(buildGbookReportPrefill(["", "  "]), "");
  assert.equal(
    buildGbookReportPrefill(["123", "456"], "流浪地球"),
    "报错反馈：影片《流浪地球》(ID 123) 无法播放，请检查修复。",
  );
  assert.equal(
    buildGbookReportPrefill("123"),
    "报错反馈：影片 ID 123 无法播放，请检查修复。",
  );
  assert.equal(
    buildGbookReportPrefill("播放黑屏"),
    "报错反馈：播放黑屏，请检查修复。",
  );
  assert.ok(buildGbookReportPrefill("1", "A".repeat(300)).length <= 255);
});
