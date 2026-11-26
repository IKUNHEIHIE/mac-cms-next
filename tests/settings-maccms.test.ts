import test from "node:test";
import assert from "node:assert/strict";
import { normalizeThemeConfig } from "../src/lib/settings";
import { poster, safeHref, timeAgo } from "../src/lib/maccms";

test("normalizeThemeConfig migrates legacy conch name and asset paths", () => {
  const res = normalizeThemeConfig({
    name: "conch",
    logoB: "/theme/conch/asset/img/logo_black.png",
    logoW: "/theme/conch/asset/img/logo_white.png",
    darkMode: false,
  });
  assert.equal(res.name, "mxone");
  assert.equal(res.defaultMode, "sky");
  assert.equal(res.logoLight, "/theme/mxone/logo-light.svg");
  assert.equal(res.logoDark, "/theme/mxone/logo-dark.svg");
  assert.equal(res.yugaoTypeId, 45);
});

test("normalizeThemeConfig preserves valid custom theme values", () => {
  const res = normalizeThemeConfig({
    name: "mxone",
    defaultMode: "dark",
    logoLight: "/media/custom-light.png",
    showYugao: 0,
  });
  assert.equal(res.defaultMode, "dark");
  assert.equal(res.logoLight, "/media/custom-light.png");
  assert.equal(res.showYugao, 0);
});

test("poster uses mxone nopic fallback", () => {
  assert.equal(poster(""), "/theme/mxone/nopic.svg");
  assert.equal(poster(null), "/theme/mxone/nopic.svg");
  assert.equal(poster("https://img.example.com/a.jpg"), "https://img.example.com/a.jpg");
});

test("safeHref rejects javascript/data schemes and allows http/https/relative", () => {
  assert.equal(safeHref("javascript:alert(1)"), "#");
  assert.equal(safeHref("data:text/html,<script>"), "#");
  assert.equal(safeHref("https://example.com/v"), "https://example.com/v");
  assert.equal(safeHref("/vod/detail/1"), "/vod/detail/1");
  assert.equal(safeHref("https://example.com/\x00v"), "#");
  assert.equal(safeHref("https://example.com/v\nnext"), "#");
  assert.equal(safeHref("/vod/detail/1\r\nHeader:x"), "#");
  assert.equal(safeHref("/vod/detail/1\x7f"), "#");
});

test("timeAgo formats relative Chinese labels", () => {
  const now = Math.floor(Date.now() / 1000);
  assert.equal(timeAgo(now - 20), "刚刚");
  assert.equal(timeAgo(now - 180), "3分钟前");
  assert.equal(timeAgo(now - 7200), "2小时前");
});
