import test from "node:test";
import assert from "node:assert/strict";
import { defaultSettings, normalizeThemeConfig, type Settings } from "../src/lib/settings";
import type { SiteType } from "../src/lib/site";
import { fillUpTo, loadHomeData, type HomeDb } from "../src/lib/homeData";

type Item = { vodId: number; vodName: string };

const item = (vodId: number): Item => ({ vodId, vodName: `影片-${vodId}` });

const sampleTypes: SiteType[] = [
  { typeId: 1, typeName: "电影", typeEn: "dianying", typePid: 0, typeMid: 1, typeExtend: null },
  { typeId: 2, typeName: "电视剧", typeEn: "lianxuju", typePid: 0, typeMid: 1, typeExtend: null },
  { typeId: 3, typeName: "综艺", typeEn: "zongyi", typePid: 0, typeMid: 1, typeExtend: null },
  { typeId: 4, typeName: "动漫", typeEn: "dongman", typePid: 0, typeMid: 1, typeExtend: null },
];

function makeVodRow(vodId: number, extra: Record<string, unknown> = {}) {
  return {
    vodId,
    typeId: 6,
    typeId1: 1,
    vodName: `测试影片 ${vodId}`,
    vodSub: "",
    vodPic: `https://img.example.com/${vodId}.jpg`,
    vodPicThumb: "",
    vodPicSlide: "",
    vodRemarks: "HD",
    vodSerial: "0",
    vodScore: 8.5,
    vodYear: "2026",
    vodClass: "剧情",
    vodActor: "演员A",
    vodPlayFrom: "lzm3u8",
    vodPlayUrl: `正片$https://play.example.com/${vodId}.m3u8`,
    ...extra,
  };
}

test("fillUpTo returns all fallback items when primary is empty", () => {
  const fallback = [1, 2, 3, 4, 5, 6].map(item);
  const res = fillUpTo<Item>([], fallback, 6);
  assert.deepEqual(res, fallback);
});

test("fillUpTo deduplicates overlapping vodIds and keeps primary items first", () => {
  const primary = [10, 20].map(item);
  const fallback = [20, 30, 10, 40, 50, 60, 70].map(item);
  const res = fillUpTo(primary, fallback, 6);
  assert.deepEqual(
    res.map((x) => x.vodId),
    [10, 20, 30, 40, 50, 60],
  );
});

test("fillUpTo returns primary.slice(0, limit) when primary already meets limit", () => {
  const primary = [1, 2, 3, 4, 5, 6, 7, 8].map(item);
  const fallback = [9, 10].map(item);
  const res = fillUpTo(primary, fallback, 6);
  assert.deepEqual(
    res.map((x) => x.vodId),
    [1, 2, 3, 4, 5, 6],
  );
  assert.deepEqual(fillUpTo(primary, fallback, 0), []);
});

test("loadHomeData backfills empty vod_level=9/5 and prefers yugaoTypeId=45 over level=3/state", async () => {
  const queries: string[] = [];
  const fakeDb: HomeDb = {
    vod: {
      async findMany(args) {
        const where = (args.where ?? {}) as Record<string, unknown>;
        queries.push(JSON.stringify(where));
        if (where.vodLevel === 9 || where.vodLevel === 5 || where.vodLevel === 3) {
          return [];
        }
        if (where.typeId === 45) {
          return [makeVodRow(4501, { typeId: 45, vodName: "预告片A" })];
        }
        return [1, 2, 3, 4, 5, 6, 7].map((id) => makeVodRow(id));
      },
      async count() {
        return 42;
      },
    },
    type: {
      async findUnique(args) {
        if (args.where.typeId === 45) {
          return { typeId: 45, typeName: "预告片", typePid: 1, typeStatus: 1 };
        }
        return null;
      },
      async findMany() {
        return [
          { typeId: 1, typeName: "电影" },
          { typeId: 6, typeName: "动作片" },
          { typeId: 45, typeName: "预告片" },
        ];
      },
    },
    topic: {
      async findMany() {
        return [];
      },
    },
    art: {
      async findMany() {
        return [];
      },
    },
    link: {
      async findMany() {
        return [];
      },
    },
  };

  const settings: Settings = {
    site: defaultSettings.site,
    theme: normalizeThemeConfig({ slideNum: 6, yugaoTypeId: 45, categoryHomeIds: [1] }),
  };

  const data = await loadHomeData(settings, sampleTypes, fakeDb);

  assert.equal(data.bannerItems.length, 6);
  assert.equal(data.hotLinks.length, 6);
  assert.equal(data.todayCount, 42);
  assert.equal(data.yugao.length, 1);
  assert.equal(data.yugao[0].vodId, 4501);
  assert.equal(data.sections.length, 1);
  assert.equal(data.sections[0].rank[0]?.typeName, "动作片");
  assert.equal(
    queries.some((q) => q.includes('"vodLevel":3') || q.includes("预告片")),
    false,
  );
});

test("loadHomeData falls back yugao to vodLevel=3 then vodState and skips disabled sections", async () => {
  let countCalled = false;
  let topicCalled = false;
  let artCalled = false;

  const fakeDb: HomeDb = {
    vod: {
      async findMany(args) {
        const where = (args.where ?? {}) as Record<string, unknown>;
        if (where.typeId === 45 || where.vodLevel === 3) return [];
        if (where.vodState === "预告片") return [makeVodRow(999, { vodName: "状态预告" })];
        return [makeVodRow(101)];
      },
      async count() {
        countCalled = true;
        return 10;
      },
    },
    type: {
      async findUnique() {
        return null;
      },
      async findMany() {
        return [];
      },
    },
    topic: {
      async findMany() {
        topicCalled = true;
        return [];
      },
    },
    art: {
      async findMany() {
        artCalled = true;
        return [];
      },
    },
    link: {
      async findMany() {
        return [];
      },
    },
  };

  const yugaoFallbackSettings: Settings = {
    site: defaultSettings.site,
    theme: normalizeThemeConfig({
      banner: 0,
      showTodayCount: 0,
      showRankSide: 0,
      showTopicHome: 0,
      showArtHome: 0,
      showNewTabs: 0,
      showYugao: 1,
      yugaoTypeId: 45,
      categoryHomeIds: [1],
    }),
  };

  const data = await loadHomeData(yugaoFallbackSettings, sampleTypes, fakeDb);

  assert.equal(data.bannerItems.length, 0);
  assert.equal(data.todayCount, null);
  assert.equal(data.yugao.length, 1);
  assert.equal(data.yugao[0].vodId, 999);
  assert.equal(data.sections[0].rank.length, 0);
  assert.equal(data.topics.length, 0);
  assert.equal(data.arts.length, 0);
  assert.equal(data.newTabs.length, 0);
  assert.equal(countCalled, false);
  assert.equal(topicCalled, false);
  assert.equal(artCalled, false);
});

test("loadHomeData stops yugao fallback at vodLevel=3, keeps topics out of banner, and falls back arts", async () => {
  const queries: string[] = [];
  const fakeDb: HomeDb = {
    vod: {
      async findMany(args) {
        const where = (args.where ?? {}) as Record<string, unknown>;
        queries.push(JSON.stringify(where));
        if (where.vodLevel === 9 || where.vodLevel === 5 || where.typeId === 45) {
          return [];
        }
        if (where.vodLevel === 3) {
          return [makeVodRow(3001, { vodName: "推荐预告" })];
        }
        return [makeVodRow(101), makeVodRow(102)];
      },
      async count() {
        return 5;
      },
    },
    type: {
      async findUnique() {
        return null;
      },
      async findMany() {
        return [];
      },
    },
    topic: {
      async findMany() {
        return [
          {
            topicId: 88,
            topicName: "专题不应该进轮播",
            topicSub: "专题副标题",
            topicPic: "https://img.example.com/topic.jpg",
            topicPicThumb: "",
            topicPicSlide: "https://img.example.com/topic-slide.jpg",
            topicBlurb: "简介",
            topicRemarks: "热",
            topicHits: 100,
          },
        ];
      },
    },
    art: {
      async findMany(args) {
        const where = (args.where ?? {}) as Record<string, unknown>;
        if (where.typeId === 5) return [];
        return [
          {
            artId: 77,
            typeId: 9,
            artName: "回退资讯",
            artPic: "https://img.example.com/art.jpg",
            artPicThumb: "",
            artBlurb: "资讯摘要",
            artTime: 1700000000,
            artHits: 50,
          },
        ];
      },
    },
    link: {
      async findMany() {
        return [{ linkId: 1, linkName: "友链", linkUrl: "https://example.com" }];
      },
    },
  };

  const settings: Settings = {
    site: defaultSettings.site,
    theme: normalizeThemeConfig({
      slideNum: 2,
      yugaoTypeId: 45,
      articleTypeId: 5,
      navIds: [1, 2, 3, 4],
      categoryHomeIds: [1],
    }),
  };

  const data = await loadHomeData(settings, sampleTypes, fakeDb);

  assert.equal(data.yugao.length, 1);
  assert.equal(data.yugao[0].vodId, 3001);
  assert.equal(
    queries.some((q) => q.includes("预告片")),
    false,
  );
  assert.equal(data.topics.length, 1);
  assert.equal(
    data.bannerItems.some((b) => b.id < 0 || b.name.includes("专题")),
    false,
  );
  assert.equal(data.arts.length, 1);
  assert.equal(data.arts[0].artId, 77);
  assert.equal(data.newTabs.length, 5);
  assert.deepEqual(
    data.newTabs.map((t) => [t.label, t.href]),
    [
      ["全部", "/vod/show"],
      ["电影", "/vod/show/1"],
      ["电视剧", "/vod/show/2"],
      ["综艺", "/vod/show/3"],
      ["动漫", "/vod/show/4"],
    ],
  );
  assert.equal(data.links.length, 1);
});

test("loadHomeData prefers vertical vodPic over vodPicSlide for stacked poster carousel", async () => {
  const fakeDb: HomeDb = {
    vod: {
      async findMany(args) {
        const where = (args.where ?? {}) as Record<string, unknown>;
        if (where.vodLevel === 9) {
          return [
            makeVodRow(10, {
              vodName: "竖版海报优先",
              vodPic: "https://img.example.com/portrait-10.jpg",
              vodPicSlide: "https://img.example.com/wide-10.jpg",
            }),
            makeVodRow(11, {
              vodName: "仅横版兜底",
              vodPic: "",
              vodPicSlide: "https://img.example.com/wide-11.jpg",
            }),
          ];
        }
        return [];
      },
      async count() {
        return 0;
      },
    },
    type: {
      async findUnique() {
        return null;
      },
      async findMany() {
        return [];
      },
    },
    topic: { async findMany() { return []; } },
    art: { async findMany() { return []; } },
    link: { async findMany() { return []; } },
  };

  const settings: Settings = {
    site: defaultSettings.site,
    theme: normalizeThemeConfig({
      slideNum: 2,
      showTodayCount: 0,
      showRankSide: 0,
      showTopicHome: 0,
      showArtHome: 0,
      showYugao: 0,
      showNewTabs: 0,
    }),
  };

  const data = await loadHomeData(settings, sampleTypes, fakeDb);
  assert.equal(data.bannerItems[0]?.pic, "https://img.example.com/portrait-10.jpg");
  assert.equal(data.bannerItems[1]?.pic, "https://img.example.com/wide-11.jpg");
});
