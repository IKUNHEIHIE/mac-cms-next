import test from "node:test";
import assert from "node:assert/strict";
import { vodPlayLink } from "../src/lib/maccms";
import { extractBigramCodes, extractVodBigrams, extractVodTags, packBigram, TAG_KIND } from "../src/lib/ngram";
import { slimVodCard } from "../src/lib/vodQuery";
import { l1Del, l1Get, l1Set, singleflight } from "../src/lib/redis";
import { defaultSettings, normalizeThemeConfig, type Settings } from "../src/lib/settings";
import type { SiteType } from "../src/lib/site";
import { loadHomeData, type HomeDb } from "../src/lib/homeData";

test("vodPlayLink avoids parsing when play fields omitted and picks m3u8 sid when present", () => {
  assert.equal(vodPlayLink({ vodId: 123 }), "/vod/play/123/0/1");
  assert.equal(
    vodPlayLink({
      vodId: 123,
      vodPlayFrom: "yun$$$lzm3u8",
      vodPlayUrl: "正片$https://example.com/share/1$$$正片$https://example.com/1.m3u8",
    }),
    "/vod/play/123/2/1",
  );
});

test("slimVodCard trims oversized strings and drops redundant actor when vodSub exists", () => {
  const res = slimVodCard({
    vodId: 7,
    vodName: "测试",
    vodSub: "a".repeat(80),
    vodActor: "b".repeat(80),
    vodClass: "c".repeat(50),
    vodPic: "/p.jpg",
  });
  assert.equal(res.vodSub.length, 40);
  assert.equal(res.vodActor, "");
  assert.equal(res.vodClass.length, 24);
});

test("L1 cache expires entries and singleflight deduplicates concurrent calls", async () => {
  const key = `test:l1:${Date.now()}`;
  l1Set(key, { ok: 1 }, 5000);
  assert.deepEqual(l1Get<{ ok: number }>(key), { ok: 1 });
  l1Del(key);
  assert.equal(l1Get(key), null);

  let runs = 0;
  const [a, b, c] = await Promise.all([
    singleflight("test:sf:1", async () => {
      runs++;
      await new Promise((r) => setTimeout(r, 20));
      return 42;
    }),
    singleflight("test:sf:1", async () => {
      runs++;
      return 99;
    }),
    singleflight("test:sf:1", async () => {
      runs++;
      return 100;
    }),
  ]);
  assert.equal(runs, 1);
  assert.equal(a, 42);
  assert.equal(b, 42);
  assert.equal(c, 42);
});

test("loadHomeData reuses sectionLists for overlapping navTabTypes without duplicate DB queries", async () => {
  const typeId1Queries: number[] = [];
  const types: SiteType[] = [
    { typeId: 1, typeName: "电影", typeEn: "dianying", typePid: 0, typeMid: 1, typeExtend: null },
    { typeId: 2, typeName: "电视剧", typeEn: "lianxuju", typePid: 0, typeMid: 1, typeExtend: null },
    { typeId: 3, typeName: "综艺", typeEn: "zongyi", typePid: 0, typeMid: 1, typeExtend: null },
    { typeId: 4, typeName: "动漫", typeEn: "dongman", typePid: 0, typeMid: 1, typeExtend: null },
  ];
  const fakeDb: HomeDb = {
    vod: {
      async findMany(args) {
        const where = (args?.where ?? {}) as Record<string, unknown>;
        if (typeof where.typeId1 === "number") {
          typeId1Queries.push(where.typeId1);
        }
        return [{ vodId: (where.typeId1 as number) || 100, vodName: "影片", vodPic: "/a.jpg" }] as never;
      },
      async count() {
        return 0;
      },
    },
    type: {
      async findUnique() { return null; },
      async findMany() { return []; },
    },
    topic: { async findMany() { return []; } },
    art: { async findMany() { return []; } },
    link: { async findMany() { return []; } },
  };
  const settings: Settings = {
    site: defaultSettings.site,
    theme: normalizeThemeConfig({
      banner: 0,
      showTodayCount: 0,
      showRankSide: 0,
      showTopicHome: 0,
      showArtHome: 0,
      showYugao: 0,
      showNewTabs: 1,
      homeNum: 12,
      categoryHomeIds: [1, 2, 3, 4],
      navIds: [1, 2, 3, 4],
    }),
  };

  const data = await loadHomeData(settings, types, fakeDb);
  // Each overlapping typeId1 (1..4) should be queried ONLY ONCE (reused by newTabs)
  assert.deepEqual(typeId1Queries.sort((a, b) => a - b), [1, 2, 3, 4]);
  assert.equal(data.newTabs.length, 5);
  assert.equal(data.newTabs[1].vods[0]?.vodId, 1);
});

test("extractBigramCodes packs CJK and ASCII bigrams losslessly with NFKC normalization", () => {
  const grams = extractBigramCodes("黑帮恋事多");
  assert.equal(grams.length, 4);
  assert.equal(grams[0], packBigram("黑".codePointAt(0)!, "帮".codePointAt(0)!));
  assert.equal(grams[3], packBigram("事".codePointAt(0)!, "多".codePointAt(0)!));

  // Case-insensitive & fullwidth NFKC normalization
  assert.deepEqual(extractBigramCodes("ＡＢＣ"), extractBigramCodes("abc"));
  // Punctuation splits runs cleanly without bridging across words
  assert.deepEqual(extractBigramCodes("战狼·2026"), [
    ...extractBigramCodes("战狼"),
    ...extractBigramCodes("2026"),
  ]);
  // 1-char query returns empty array (triggers fallback)
  assert.deepEqual(extractBigramCodes("狼"), []);
});

test("extractVodBigrams prioritizes title and caps total tokens", () => {
  const grams = extractVodBigrams(
    {
      vodName: "战狼",
      vodActor: "吴京,余男,斯科特阿金斯,倪大红,石兆琪,周晓鸥,房子斌",
      vodDirector: "吴京",
    },
    10,
  );
  assert.equal(grams.length, 10);
  assert.equal(grams[0], packBigram("战".codePointAt(0)!, "狼".codePointAt(0)!));
  assert.equal(new Set(grams).size, grams.length);
});

test("extractVodTags splits, deduplicates, and categorizes class/area/lang tags", () => {
  const tags = extractVodTags({
    vodClass: "动作, 科幻/动作，喜剧",
    vodArea: "中国大陆 / 香港",
    vodLang: "国语,粤语",
  });
  assert.deepEqual(tags, [
    { kind: TAG_KIND.class, tag: "动作" },
    { kind: TAG_KIND.class, tag: "科幻" },
    { kind: TAG_KIND.class, tag: "喜剧" },
    { kind: TAG_KIND.area, tag: "中国大陆" },
    { kind: TAG_KIND.area, tag: "香港" },
    { kind: TAG_KIND.lang, tag: "国语" },
    { kind: TAG_KIND.lang, tag: "粤语" },
  ]);
});
