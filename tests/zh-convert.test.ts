import test from "node:test";
import assert from "node:assert/strict";
import {
  convertDomSubtree,
  shouldSkipElement,
  toSimplified,
  toTraditional,
} from "../src/lib/zhConvert";

test("toTraditional converts common movie and UI phrases", () => {
  assert.equal(toTraditional("电影电视剧综艺动漫"), "電影電視劇綜藝動漫");
  assert.equal(toTraditional("最新热播排行榜"), "最新熱播排行榜");
  assert.equal(toTraditional("立即播放"), "立即播放");
  assert.equal(toTraditional("简体中文"), "簡體中文");
  assert.equal(toTraditional("首页片库专题资讯留言会员登录注册"), "首頁片庫專題資訊留言會員登錄註冊");
  assert.equal(toTraditional("高清蓝光换线路倒序正序刷新分享扫码复制"), "高清藍光換線路倒序正序刷新分享掃碼複製");
});

test("toSimplified converts Traditional text and variant forms to Simplified", () => {
  assert.equal(toSimplified("電影電視劇綜藝動漫"), "电影电视剧综艺动漫");
  assert.equal(toSimplified("最新熱播排行榜"), "最新热播排行榜");
  assert.equal(toSimplified("立即播放"), "立即播放");
  assert.equal(toSimplified("簡體中文"), "简体中文");
  assert.equal(toSimplified("臺灣影視製作與複製"), "台湾影视制作与复制");
  assert.equal(toSimplified("為什麼這裡面有歷史記錄"), "为什么这里面有历史记录");
});

test("toTraditional and toSimplified round-trip UI and movie vocabulary cleanly", () => {
  const samples = [
    "电影电视剧综艺动漫",
    "最新热播排行榜",
    "立即播放",
    "简体中文",
    "猜你喜欢",
    "全部影片按时间排序",
    "更新至第24集全完结",
    "导演主演地区语言年份评分",
    "复制链接成功，请刷新页面重试",
    "这里没有找到相关结果",
    "回复评论与恢复默认设置",
    "后台管理与影后传奇",
  ];
  for (const s of samples) {
    const trad = toTraditional(s);
    assert.equal(toSimplified(trad), s, `round-trip S->T->S failed for: ${s} -> ${trad}`);
  }
});

test("toTraditional and toSimplified preserve ASCII, punctuation, numbers, and empty strings", () => {
  const mixed = "MXone V10.6 - 2026 https://example.com/vod/play/1/1/1?wd=test";
  assert.equal(toTraditional(""), "");
  assert.equal(toSimplified(""), "");
  assert.equal(toTraditional(mixed), mixed);
  assert.equal(toSimplified(mixed), mixed);
});

test("shouldSkipElement identifies skipped interactive and code tags case-insensitively", () => {
  for (const tag of ["SCRIPT", "STYLE", "INPUT", "TEXTAREA", "CODE", "PRE"]) {
    assert.equal(shouldSkipElement(tag), true, `expected ${tag} to be skipped`);
    assert.equal(shouldSkipElement(tag.toLowerCase()), true, `expected ${tag.toLowerCase()} to be skipped`);
  }
  for (const tag of ["DIV", "SPAN", "P", "A", "BUTTON", "H1", "LI"]) {
    assert.equal(shouldSkipElement(tag), false, `expected ${tag} not to be skipped`);
  }
});

test("convertDomSubtree converts normal text nodes and skips SCRIPT/STYLE/INPUT/TEXTAREA/CODE/PRE", () => {
  type MockEl = { tagName: string; parentElement: MockEl | null };
  type MockTextNode = { nodeValue: string | null; parentElement: MockEl | null };

  const rootEl: MockEl = { tagName: "DIV", parentElement: null };
  const makeEl = (tagName: string, parent: MockEl = rootEl): MockEl => ({
    tagName,
    parentElement: parent,
  });

  const normalText: MockTextNode = { nodeValue: "电影电视剧综艺动漫", parentElement: makeEl("SPAN") };
  const emptyText: MockTextNode = { nodeValue: "   \n ", parentElement: makeEl("P") };
  const scriptText: MockTextNode = { nodeValue: "const title = '电影';", parentElement: makeEl("SCRIPT") };
  const styleText: MockTextNode = { nodeValue: "/* 电视剧 */", parentElement: makeEl("STYLE") };
  const inputText: MockTextNode = { nodeValue: "电影搜索", parentElement: makeEl("INPUT") };
  const textareaText: MockTextNode = { nodeValue: "留言内容", parentElement: makeEl("TEXTAREA") };
  const codeText: MockTextNode = { nodeValue: "电影代码", parentElement: makeEl("CODE") };
  const nestedPreText: MockTextNode = {
    nodeValue: "综艺片段",
    parentElement: makeEl("SPAN", makeEl("PRE")),
  };

  const allNodes = [
    normalText,
    emptyText,
    scriptText,
    styleText,
    inputText,
    textareaText,
    codeText,
    nestedPreText,
  ];

  const prevDoc = (globalThis as Record<string, unknown>).document;
  const prevFilter = (globalThis as Record<string, unknown>).NodeFilter;

  (globalThis as Record<string, unknown>).NodeFilter = {
    SHOW_TEXT: 4,
    FILTER_ACCEPT: 1,
    FILTER_REJECT: 2,
    FILTER_SKIP: 3,
  };
  (globalThis as Record<string, unknown>).document = {
    createTreeWalker(
      _root: unknown,
      _whatToShow: number,
      filter: { acceptNode: (node: unknown) => number },
    ) {
      let index = -1;
      return {
        nextNode() {
          while (index + 1 < allNodes.length) {
            index += 1;
            const node = allNodes[index];
            if (filter.acceptNode(node) === 1) {
              return node;
            }
          }
          return null;
        },
      };
    },
  };

  try {
    convertDomSubtree(rootEl as unknown as HTMLElement, "t");
    assert.equal(normalText.nodeValue, "電影電視劇綜藝動漫");
    assert.equal(emptyText.nodeValue, "   \n ");
    assert.equal(scriptText.nodeValue, "const title = '电影';");
    assert.equal(styleText.nodeValue, "/* 电视剧 */");
    assert.equal(inputText.nodeValue, "电影搜索");
    assert.equal(textareaText.nodeValue, "留言内容");
    assert.equal(codeText.nodeValue, "电影代码");
    assert.equal(nestedPreText.nodeValue, "综艺片段");

    convertDomSubtree(rootEl as unknown as HTMLElement, "s");
    assert.equal(normalText.nodeValue, "电影电视剧综艺动漫");
  } finally {
    if (prevDoc === undefined) delete (globalThis as Record<string, unknown>).document;
    else (globalThis as Record<string, unknown>).document = prevDoc;

    if (prevFilter === undefined) delete (globalThis as Record<string, unknown>).NodeFilter;
    else (globalThis as Record<string, unknown>).NodeFilter = prevFilter;
  }
});
