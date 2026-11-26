import test from "node:test";
import assert from "node:assert/strict";
import { checkSiteFlags, isCopyrightBlocked } from "../src/lib/siteGuards";

const enabledFlags = {
  site_status: 1,
  user_status: 1,
  gbook_status: 1,
  comment_status: 1,
};

test("checkSiteFlags returns 503 when site_status is not 1", () => {
  const siteDown = { ...enabledFlags, site_status: 0, user_status: 0 };
  assert.deepEqual(checkSiteFlags(siteDown, "site"), {
    ok: false,
    status: 503,
    msg: "站点维护中，暂不开放",
  });
  assert.deepEqual(checkSiteFlags(siteDown, "user"), {
    ok: false,
    status: 503,
    msg: "站点维护中，暂不开放",
  });
  assert.deepEqual(checkSiteFlags(siteDown, "gbook"), {
    ok: false,
    status: 503,
    msg: "站点维护中，暂不开放",
  });
  assert.deepEqual(checkSiteFlags(siteDown, "comment"), {
    ok: false,
    status: 503,
    msg: "站点维护中，暂不开放",
  });
});

test("checkSiteFlags enforces user, gbook, and comment switches", () => {
  assert.deepEqual(checkSiteFlags({ ...enabledFlags, user_status: 0 }, "user"), {
    ok: false,
    status: 403,
    msg: "会员功能已关闭",
  });
  assert.deepEqual(checkSiteFlags({ ...enabledFlags, gbook_status: 0 }, "gbook"), {
    ok: false,
    status: 403,
    msg: "留言功能已关闭",
  });
  assert.deepEqual(checkSiteFlags({ ...enabledFlags, comment_status: 0 }, "comment"), {
    ok: false,
    status: 403,
    msg: "评论功能已关闭",
  });
});

test("checkSiteFlags returns ok when site and requested feature are enabled", () => {
  assert.deepEqual(checkSiteFlags({ ...enabledFlags, user_status: 0 }, "site"), { ok: true });
  assert.deepEqual(checkSiteFlags(enabledFlags, "user"), { ok: true });
  assert.deepEqual(checkSiteFlags(enabledFlags, "gbook"), { ok: true });
  assert.deepEqual(checkSiteFlags(enabledFlags, "comment"), { ok: true });
});

test("isCopyrightBlocked checks global copyright_status and vodCopyright", () => {
  assert.equal(isCopyrightBlocked({ copyright_status: 1 }, { vodCopyright: 0 }), true);
  assert.equal(isCopyrightBlocked({ copyright_status: 0 }, { vodCopyright: 1 }), true);
  assert.equal(isCopyrightBlocked({ copyright_status: 1 }, { vodCopyright: 1 }), true);
  assert.equal(isCopyrightBlocked({ copyright_status: 0 }, { vodCopyright: 0 }), false);
  assert.equal(isCopyrightBlocked({ copyright_status: 0 }, { vodCopyright: null }), false);
  assert.equal(isCopyrightBlocked({ copyright_status: 0 }, {}), false);
});
