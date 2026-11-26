import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAuthHref,
  formatMemberExpiry,
  isCategoryAllowed,
  parseGroupId,
  parseGroupPermissions,
  resolveMemberRedirect,
  resolvePlayProgressLabel,
  safeMemberRedirect,
  sanitizePortraitUrl,
  validateFormFieldValue,
} from "../src/lib/memberCenter";

test("safeMemberRedirect allows safe same-origin paths and rejects open-redirect payloads", () => {
  assert.equal(safeMemberRedirect("/vod/detail/42"), "/vod/detail/42");
  assert.equal(safeMemberRedirect("/vod/play/5/1/2?t=10#player"), "/vod/play/5/1/2?t=10#player");
  assert.equal(safeMemberRedirect(["/user/favs?page=2", "/evil"]), "/user/favs?page=2");
  assert.equal(safeMemberRedirect(["", "  /vod/show  "]), "/vod/show");

  assert.equal(safeMemberRedirect(undefined), "/user");
  assert.equal(safeMemberRedirect(""), "/user");
  assert.equal(safeMemberRedirect("https://evil.example/phish"), "/user");
  assert.equal(safeMemberRedirect("http://localhost:3000/user"), "/user");
  assert.equal(safeMemberRedirect("//evil.example"), "/user");
  assert.equal(safeMemberRedirect("///evil.example"), "/user");
  assert.equal(safeMemberRedirect("/\\evil.example"), "/user");
  assert.equal(safeMemberRedirect("/foo\\bar"), "/user");
  assert.equal(safeMemberRedirect("javascript:alert(1)"), "/user");
  assert.equal(safeMemberRedirect("/user\r\nSet-Cookie:a=b"), "/user");
  assert.equal(safeMemberRedirect("/user/login"), "/user");
  assert.equal(safeMemberRedirect("/user/login/"), "/user");
  assert.equal(safeMemberRedirect("/user/reg?redirect=/user"), "/user");
  assert.equal(safeMemberRedirect("/user/reg/?a=1"), "/user");
  assert.equal(safeMemberRedirect("/user/findpass"), "/user");
  assert.equal(safeMemberRedirect("/user/findpass/"), "/user");
});

test("resolveMemberRedirect checks redirect then next and buildAuthHref preserves safe targets", () => {
  assert.equal(
    resolveMemberRedirect({ redirect: "/vod/detail/8", next: "/user/favs" }),
    "/vod/detail/8",
  );
  assert.equal(
    resolveMemberRedirect({ redirect: "https://evil.example", next: "/user/favs" }),
    "/user/favs",
  );
  assert.equal(resolveMemberRedirect({ redirect: "//evil", next: "/\\bad" }), "/user");

  assert.equal(buildAuthHref("/user/reg", "/user"), "/user/reg");
  assert.equal(buildAuthHref("/user/reg", "https://evil.example"), "/user/reg");
  assert.equal(
    buildAuthHref("/user/reg", "/vod/detail/12?tab=1"),
    "/user/reg?redirect=%2Fvod%2Fdetail%2F12%3Ftab%3D1",
  );
});

test("parseGroupId and formatMemberExpiry handle single, comma-separated, and expired states", () => {
  assert.equal(parseGroupId("3"), 3);
  assert.equal(parseGroupId("2,3"), 2);
  assert.equal(parseGroupId(""), 2);
  assert.equal(parseGroupId(null), 2);
  assert.equal(parseGroupId("invalid"), 2);

  assert.deepEqual(formatMemberExpiry("2", 0), { active: true, label: "永久有效" });
  assert.deepEqual(formatMemberExpiry("2,3", 0), { active: true, label: "永久有效" });
  assert.deepEqual(formatMemberExpiry("3", 0), { active: false, label: "未开通" });
  const exp = formatMemberExpiry("3", 1_767_225_600);
  assert.equal(exp.active, true);
  assert.match(exp.label, /^\d{4}-\d{2}-\d{2}$/);
});

test("parseGroupPermissions and isCategoryAllowed parse category lists accurately", () => {
  assert.deepEqual(parseGroupPermissions(",1,2,6,2,abc,0,-5,"), [1, 2, 6]);
  assert.deepEqual(parseGroupPermissions(""), []);
  assert.equal(isCategoryAllowed(5, []), true);
  assert.equal(isCategoryAllowed(2, [1, 2, 6]), true);
  assert.equal(isCategoryAllowed(4, [1, 2, 6]), false);
});

test("sanitizePortraitUrl accepts safe URLs and strips unsafe schemes", () => {
  assert.equal(sanitizePortraitUrl("https://cdn.example.com/a.png"), "https://cdn.example.com/a.png");
  assert.equal(sanitizePortraitUrl("/uploads/avatar.jpg"), "/uploads/avatar.jpg");
  assert.equal(sanitizePortraitUrl("javascript:alert(1)"), "");
  assert.equal(sanitizePortraitUrl("data:image/svg+xml,<svg/>"), "");
  assert.equal(sanitizePortraitUrl("//evil.example/x.png"), "");
  assert.equal(sanitizePortraitUrl("  "), "");
});

test("resolvePlayProgressLabel maps sid/nid to actual episode name with fallback", () => {
  const vod = {
    vodPlayFrom: "liangzi$$$kuaikan",
    vodPlayUrl: "第01集$https://a/1.m3u8#第02集$https://a/2.m3u8$$$HD高清$https://b/1.m3u8",
  };
  assert.equal(resolvePlayProgressLabel(vod, 1, 2), "量子资源 · 第02集");
  assert.equal(resolvePlayProgressLabel(vod, 2, 1), "快看资源 · HD高清");
  assert.equal(resolvePlayProgressLabel(vod, 9, 5), "第 5 集");
  assert.equal(resolvePlayProgressLabel({}, 0, 0), "第 1 集");
});

test("validateFormFieldValue checks required, minLength, email, pattern, and password match", () => {
  assert.equal(
    validateFormFieldValue({ name: "user_name", label: "账号", required: true }, "  ", {}),
    "请输入账号",
  );
  assert.equal(
    validateFormFieldValue(
      {
        name: "user_name",
        label: "账号",
        required: true,
        pattern: "^[\\w\\u4e00-\\u9fa5@.-]{3,30}$",
        patternMessage: "账号需为 3-30 位有效字符",
      },
      "ab",
      {},
    ),
    "账号需为 3-30 位有效字符",
  );
  assert.equal(
    validateFormFieldValue({ name: "user_pwd", label: "密码", required: true, minLength: 6 }, "123", {}),
    "密码至少需要 6 位字符",
  );
  assert.equal(
    validateFormFieldValue(
      {
        name: "user_pwd2",
        label: "确认密码",
        required: true,
        matchField: "user_pwd",
        matchMessage: "两次密码不一致",
      },
      "123456",
      { user_pwd: "654321" },
    ),
    "两次密码不一致",
  );
  assert.equal(
    validateFormFieldValue({ name: "user_email", label: "邮箱", type: "email" }, "not-an-email", {}),
    "请输入正确的邮箱格式",
  );
  assert.equal(
    validateFormFieldValue({ name: "user_email", label: "邮箱", type: "email" }, "", {}),
    "",
  );
  assert.equal(
    validateFormFieldValue({ name: "user_email", label: "邮箱", type: "email" }, "u@example.com", {}),
    "",
  );
});
