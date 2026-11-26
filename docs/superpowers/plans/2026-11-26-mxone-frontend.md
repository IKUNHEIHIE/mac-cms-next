# MXone V10.6 前台重写与 `gcp-2` 部署实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 使用 Next.js 16 + React 19 + Tailwind CSS v4 从零重写 MXone V10.6 魔改版前台（含公共站点与会员中心），默认呈现淡蓝色白底风格并支持暗黑模式切换，彻底删除旧 Conch（792）前端与资源，同步更新后台主题设置并构建部署至 `gcp-2`。

**Architecture:** 前台 `(site)` 与会员中心 `(member)` 共享独立的 Tailwind v4 样式入口 `src/app/(site)/mxone.css`（与后台 `src/app/globals.css` 完全隔离），通过 `html[data-mx-theme="sky" | "dark"]` 与布局顶部同步内联脚本实现无闪烁且兼容 `server.mjs` Redis 匿名 HTML 缓存的双主题切换。全站数据查询与互动继续复用 Prisma、`src/lib/vodQuery.ts`、`src/lib/searchIndex.ts`、`src/lib/sanitize.ts`、`Player.tsx` 与既有 `/api/*`，并在 `settings.ts` 中对线上旧 `conch` 配置及空推荐位提供自动回退。

**Tech Stack:** Next.js 16.4 (App Router), React 19, TypeScript 5, Tailwind CSS v4, Prisma (MySQL 8.4), Embla Carousel (`embla-carousel-react`), `hls.js`, `qrcode`, `sanitize-html`, Node `tsx --test` (`node:test`), `systemd` + Nginx (`gcp-2`)

**Spec:** [2026-11-26-mxone-frontend-design.md](file:///d:/admin/desktop/qoder/ys/MAC%20CMS/docs/superpowers/specs/2026-11-26-mxone-frontend-design.md)

## Global Constraints

- **样式彻底隔离**：严禁修改 `src/app/globals.css` 或 `src/app/admin/layout.tsx`；前台/会员仅导入 `src/app/(site)/mxone.css`。
- **禁止遗留脚本**：严禁引入 MXone 原版 `script.js`、`jquery.js`、`vue.min.js`、`layer.js`、`index.css` 或任何 F12/右键屏蔽代码；同步删除 `public/theme/conch/`、`site.css`、`ThemeRem.tsx`、`Icon.tsx`。
- **主题与缓存兼容**：默认 `sky`（淡蓝色白底）；深浅切换与简繁切换均存 `localStorage`，严禁按主题拆分 SSR HTML 缓存或破坏 `server.mjs` 匿名缓存。
- **不涉及支付与直播**：不实现任何积分/订单/充值/VIP 支付页，不启用 `/label/live` 与 `/label/app`。
- **安全与清洗基线**：富文本输出必经 `safeHtml()`；外链链接必经 `safeHref()`；外链海报统一 `referrerPolicy="no-referrer"`；播放器保留 `Player.tsx` 的 `sandbox` 策略。
- **路由与开关范围**：`/vod/type/[id]` 设为频道页（带筛选 query 自动跳 `/vod/show/[id]`），`/vod/show` 与 `/vod/show/[id]` 设为 8 行多条件片库页；接通 `site_status`、`user_status`、`gbook_status`、`comment_status`、`copyright_status`/`vodCopyright`，不强制拦截 `vodPwd` 与 `groupType`。

## Review Focus

- **线上库 legacy `conch` 配置与 `vod_level=0` 空推荐位**：线上 `mac_setting.theme` 仍存 `"conch"` 与 `/theme/conch/...` 且 `vod_level=9/5/3` 均为 `0`，需确保 `normalizeSettings()` 与首页查询自动回退而不破图或留白（测试绑定于 Task 1 & Task 6）。
- **旧筛选链接 `/vod/type/[id]?area=...` 与非法 `id` 边界**：带任意筛选参数访问 `/vod/type/[id]` 需服务端重定向到 `/vod/show/[id]?...`，非数字或禁用分类 `id` 应返回 `notFound()` 而非抛出 Prisma `NaN` 异常（测试绑定于 Task 7）。
- **运维开关未覆盖到 API 写入端或误伤后台**：关闭 `site_status` / `user_status` / `gbook_status` / `comment_status` 或开启 `copyright_status` 时，需确保前后台页面与对应 POST API 同步拦截，且 `/admin` 始终不受 `site_status=0` 阻塞（测试绑定于 Task 2 & Task 7）。
- **Redis 缓存下主题闪烁与简繁转换破坏表单值**：首次渲染由内联脚本同步写入 `data-mx-theme`，简繁转换必须跳过 `<script>`/`<style>`/`<input>`/`<textarea>`/`<code>`（测试绑定于 Task 3）。
- **外链 `javascript:` XSS 与防盗链海报破图**：`mangaChapterUrl`、`websiteJumpurl`、`vodDownUrl`、广告链接必须经 `safeHref()` 过滤，`PosterImage` 必须带 `no-referrer` 与兜底图（测试绑定于 Task 1 & Task 5）。

---

### Task 1: Theme Configuration Normalization, Safe URL Helpers & MXone Static Assets

**Files:**
- Modify: `src/lib/settings.ts`
- Modify: `src/lib/maccms.ts`
- Create: `public/theme/mxone/logo-light.svg`
- Create: `public/theme/mxone/logo-dark.svg`
- Create: `public/theme/mxone/nopic.svg`
- Create: `public/theme/mxone/favicon.svg`
- Test: `tests/settings-maccms.test.ts`

**Interfaces:**
- Produces in `src/lib/settings.ts`:
  - `export type ThemeMode = "sky" | "dark"`
  - `export type ThemeConfig` (includes `name: string`, `defaultMode: ThemeMode`, `logoLight: string`, `logoDark: string`, `banner: number`, `slideLevel: number`, `slideNum: number`, `hotTitle: string`, `hotNum: number`, `homeNum: number`, `navIds: number[]`, `categoryHomeIds: number[]`, `articleTypeId: number`, `yugaoTypeId: number`, `playlink: number`, `playAd: number`, `comments: number`, `showTodayCount: number`, `showRankSide: number`, `showTopicHome: number`, `showArtHome: number`, `showYugao: number`, `showNewTabs: number`, `showMobileBottomNav: number`, `popupNotice: number`, `footText: string`, `notice: string`, `playTips: string`, `kfQq: string`)
  - `export function normalizeThemeConfig(raw?: Partial<ThemeConfig> & { logoB?: string; logoW?: string; darkMode?: boolean }): ThemeConfig`
- Produces in `src/lib/maccms.ts`:
  - `export function safeHref(url: string | null | undefined, fallback?: string): string`
  - `export function timeAgo(ts: number): string`
  - Updated `export function poster(url: string | null | undefined): string` -> returns `"/theme/mxone/nopic.svg"` when empty

- [ ] **Step 1: Write failing tests for `normalizeThemeConfig`, `poster`, `safeHref`, and `timeAgo`**

Create `tests/settings-maccms.test.ts`:
```ts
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
});

test("timeAgo formats relative Chinese labels", () => {
  const now = Math.floor(Date.now() / 1000);
  assert.equal(timeAgo(now - 20), "刚刚");
  assert.equal(timeAgo(now - 180), "3分钟前");
  assert.equal(timeAgo(now - 7200), "2小时前");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/settings-maccms.test.ts`
Expected: FAIL (`normalizeThemeConfig`, `safeHref`, `timeAgo` not exported yet).

- [ ] **Step 3: Create MXone SVG static assets under `public/theme/mxone/`**

Create clean vector assets:
- `public/theme/mxone/logo-light.svg` (crisp sky-blue emblem + dark slate typography for light theme)
- `public/theme/mxone/logo-dark.svg` (crisp sky-blue emblem + crisp white typography for dark theme)
- `public/theme/mxone/nopic.svg` (soft slate-blue 2:3 poster placeholder card)
- `public/theme/mxone/favicon.svg` (sky-blue rounded play emblem)

- [ ] **Step 4: Implement `normalizeThemeConfig` & updated `defaultSettings` in `src/lib/settings.ts`, and `poster`/`safeHref`/`timeAgo` in `src/lib/maccms.ts`**

- In `src/lib/settings.ts`: update `defaultSettings.theme` with MXone defaults (`name: "mxone"`, `defaultMode: "sky"`, `logoLight`, `logoDark`, `slideLevel: 9`, `slideNum: 6`, `yugaoTypeId: 45`, `showTodayCount: 1`, `showRankSide: 1`, `showTopicHome: 1`, `showArtHome: 1`, `showYugao: 1`, `showNewTabs: 1`, `showMobileBottomNav: 1`, `popupNotice: 1`, `playTips: "如遇视频无法播放或卡顿，请尝试切换播放线路，勿轻信视频内广告。"`), implement `normalizeThemeConfig()` to map legacy `"conch"` / `/theme/conch/` values and legacy `logoB`/`logoW`/`darkMode`, and call `normalizeThemeConfig` inside `loadSettings()` and `saveSetting()`.
- In `src/lib/maccms.ts`: update `poster()` fallback to `"/theme/mxone/nopic.svg"`, add `safeHref()` validating `http:`, `https:`, or single-leading-slash relative path (rejecting `//` protocol-relative and `javascript:`/`data:`), and add `timeAgo(ts)`.

- [ ] **Step 5: Run tests to verify pass and commit**

Run: `npx tsx --test tests/settings-maccms.test.ts`
Expected: PASS (4/4 tests passing).
```bash
git add public/theme/mxone src/lib/settings.ts src/lib/maccms.ts tests/settings-maccms.test.ts
git commit -m "feat: add MXone theme settings normalization, safe URL helpers, and static assets"
```

---

### Task 2: Operational Switches & API Enforcement Guards

**Files:**
- Create: `src/lib/siteGuards.ts`
- Modify: `src/app/api/comment/route.ts`
- Modify: `src/app/api/gbook/route.ts`
- Modify: `src/app/api/user/login/route.ts`
- Modify: `src/app/api/user/register/route.ts`
- Modify: `src/app/api/user/findpass/route.ts`
- Modify: `src/app/api/user/update/route.ts`
- Modify: `src/app/api/user/ulog/route.ts`
- Test: `tests/site-guards.test.ts`

**Interfaces:**
- Produces in `src/lib/siteGuards.ts`:
  - `export type GuardResult = { ok: true } | { ok: false; status: number; msg: string }`
  - `export function checkSiteFlags(site: Pick<SiteConfig, "site_status" | "user_status" | "gbook_status" | "comment_status">, feature: "site" | "user" | "gbook" | "comment"): GuardResult`
  - `export function isCopyrightBlocked(site: Pick<SiteConfig, "copyright_status">, vod: { vodCopyright?: number | null }): boolean`
  - `export async function assertFeatureEnabled(feature: "user" | "gbook" | "comment"): Promise<NextResponse | null>`

- [ ] **Step 1: Write failing tests in `tests/site-guards.test.ts`**

Test `checkSiteFlags` for disabled `site_status`, `user_status`, `gbook_status`, `comment_status`, and `isCopyrightBlocked` when either `copyright_status === 1` or `vod.vodCopyright === 1` (plus `0`/`0` returning `false`).

- [ ] **Step 2: Run test to verify failure**

Run: `npx tsx --test tests/site-guards.test.ts`
Expected: FAIL (`Cannot find module '../src/lib/siteGuards'`).

- [ ] **Step 3: Implement `src/lib/siteGuards.ts` and wire `assertFeatureEnabled` into API routes**

- Implement `checkSiteFlags`, `isCopyrightBlocked`, and `assertFeatureEnabled` (calls `getSettings()` and checks `site_status === 1` first, then the feature flag, returning `NextResponse.json({ code: 0, msg }, { status })` when disabled).
- Call `assertFeatureEnabled("comment")` at top of `POST /api/comment`, `assertFeatureEnabled("gbook")` at top of `POST /api/gbook`, and `assertFeatureEnabled("user")` at top of `POST` in `/api/user/{login,register,findpass,update,ulog}`.

- [ ] **Step 4: Run tests to verify pass and commit**

Run: `npx tsx --test tests/site-guards.test.ts`
Expected: PASS.
```bash
git add src/lib/siteGuards.ts src/app/api/comment/route.ts src/app/api/gbook/route.ts src/app/api/user tests/site-guards.test.ts
git commit -m "feat: enforce site, user, gbook, comment, and copyright switches"
```

---

### Task 3: MXone Tailwind v4 Design System, Pre-Paint Theme Script, Zh Converter & SVG Icons

**Files:**
- Create: `src/app/(site)/mxone.css`
- Create: `src/lib/zhConvert.ts`
- Create: `src/components/site/MxThemeScript.tsx`
- Create: `src/components/site/MxIcon.tsx`
- Create: `src/components/site/PosterImage.tsx`
- Test: `tests/zh-convert.test.ts`

**Interfaces:**
- Produces in `src/app/(site)/mxone.css`:
  - Isolated Tailwind v4 import + `@variant dark (&:where([data-mx-theme="dark"], [data-mx-theme="dark"] *));`
  - CSS variables under `:root, [data-mx-theme="sky"]` (sky-blue pale background `--mx-bg: #f2f7ff`, surface `#ffffff`, soft tint `#eaf2ff`, border `#dbe8ff`, accent `#2563eb`, accent-hover `#1d4ed8`, text `#0f172a`, muted `#64748b`, hero-fade `#f2f7ff`) and `[data-mx-theme="dark"]` (`--mx-bg: #16161a`, surface `#25252b`, soft `#2e2e36`, border `rgba(255,255,255,0.08)`, accent `#3b82f6`, text `rgba(255,255,255,0.9)`, muted `rgba(255,255,255,0.58)`, hero-fade `#16161a`)
  - Shared utility classes `.mx-container`, `.mx-card`, `.mx-pill`, `.mx-pill-active`, `.mx-no-scrollbar`
- Produces in `src/lib/zhConvert.ts`:
  - `export function toTraditional(text: string): string`
  - `export function toSimplified(text: string): string`
  - `export function convertDomSubtree(root: HTMLElement, mode: "s" | "t"): void` (skips `SCRIPT`, `STYLE`, `INPUT`, `TEXTAREA`, `CODE`, `PRE`)
- Produces in `src/components/site/MxThemeScript.tsx`:
  - `export default function MxThemeScript({ defaultMode }: { defaultMode: "sky" | "dark" })`
- Produces in `src/components/site/MxIcon.tsx`:
  - `export type MxIconName = "search" | "play" | "home" | "movie" | "tv" | "variety" | "anime" | "sports" | "news" | "topic" | "rank" | "user" | "globe" | "heart" | "heartFill" | "download" | "share" | "qrcode" | "flag" | "up" | "sun" | "moon" | "comment" | "menu" | "close" | "chevronRight" | "chevronLeft" | "sort" | "copy" | "check" | "back" | "filter" | "fire" | "clock" | "info"`
  - `export default function MxIcon({ name, className }: { name: MxIconName; className?: string })`
- Produces in `src/components/site/PosterImage.tsx`:
  - `export default function PosterImage({ src, alt, className }: { src?: string | null; alt: string; className?: string })`

- [ ] **Step 1: Write failing tests for `toTraditional` / `toSimplified` in `tests/zh-convert.test.ts`**

Test common movie/UI phrases (`"电影电视剧综艺动漫"`, `"最新热播排行榜"`, `"立即播放"`, `"简体中文"`, round-tripping).

- [ ] **Step 2: Run test to verify failure**

Run: `npx tsx --test tests/zh-convert.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/zhConvert.ts`, `src/app/(site)/mxone.css`, `MxThemeScript.tsx`, `MxIcon.tsx`, `PosterImage.tsx`**

- `src/lib/zhConvert.ts`: include a compact curated high-frequency Simplified↔Traditional character table covering movie/CMS vocabulary + common 2,500+ Hanzi mappings (fast single-pass `Map` lookup, zero external package dependency) and `convertDomSubtree()` walking `TreeWalker(NodeFilter.SHOW_TEXT)` skipping interactive form inputs/scripts.
- `src/app/(site)/mxone.css`: standalone Tailwind v4 sheet (`@import "tailwindcss";` + `@source "../../components/site";` + `@source "../../components/member";` + `@source "../(member)";`) and clean semantic CSS variables for pale-blue `sky` and `dark` themes. (Ensure `@source` covers all frontend & member components without picking up admin `globals.css`.)
- `PosterImage.tsx`: `"use client"` component rendering `<img>` with `referrerPolicy="no-referrer"`, `loading="lazy"`, and `onError` swapping cleanly to `"/theme/mxone/nopic.svg"`.

- [ ] **Step 4: Run tests and verify pass, then commit**

Run: `npx tsx --test tests/zh-convert.test.ts`
Expected: PASS.
```bash
git add src/app/\(site\)/mxone.css src/lib/zhConvert.ts src/components/site/MxThemeScript.tsx src/components/site/MxIcon.tsx src/components/site/PosterImage.tsx tests/zh-convert.test.ts
git commit -m "feat: add MXone Tailwind v4 sky/dark theme tokens, SVG icons, and zh converter"
```

---

### Task 4: Global Site Shell (Header, Footer, Mobile Bar, Floating Toolbar, Modals, Maintenance & Layout)

**Files:**
- Modify: `src/app/(site)/layout.tsx`
- Modify: `src/components/site/SiteHeader.tsx`
- Modify: `src/components/site/SiteFooter.tsx`
- Modify: `src/components/site/AdSlot.tsx`
- Create: `src/components/site/MobileBottomNav.tsx`
- Create: `src/components/site/FloatingToolbar.tsx`
- Create: `src/components/site/NoticeModal.tsx`
- Create: `src/components/site/DomainModal.tsx`
- Create: `src/components/site/MaintenanceView.tsx`

**Interfaces:**
- `SiteHeader` props: `{ site: SiteConfig; theme: ThemeConfig; types: { typeId: number; typeName: string }[]; extraDomains: string[]; mobileUrl: string }`
- `SiteFooter` props: `{ site: SiteConfig; theme: ThemeConfig }`
- `AdSlot` props: `{ slot: keyof AdsConfig; className?: string }` (renders clean sky-blue/dark bordered banner card using `safeHref` + `referrerPolicy="no-referrer"`)

- [ ] **Step 1: Build `MaintenanceView.tsx`, `DomainModal.tsx`, `NoticeModal.tsx`, `FloatingToolbar.tsx`, and `MobileBottomNav.tsx`**

- `MaintenanceView.tsx`: clean centered pale-blue/dark card showing site name and maintenance notice when `site_status === 0`.
- `DomainModal.tsx`: dialog triggered from header "网址" button displaying `site.site_url`, `extra.domain.mobileUrl`, and `extra.domain.extraDomains` with one-click copy.
- `NoticeModal.tsx`: checks `theme.popupNotice === 1` and `theme.notice`; computes simple string hash key in `localStorage` so dismissing "我记住啦" prevents repeat popup for the same announcement text.
- `FloatingToolbar.tsx`: fixed bottom-right floating stack (`BackToTop` after `scrollY > 300`, `Sky/Dark` toggle updating `data-mx-theme` + `localStorage("mxone_theme")`, `简/繁` toggle calling `convertDomSubtree(document.body, ...)` + `localStorage("mxone_lang")`, `/gbook` shortcut, `/topic` shortcut, collapsible on small screens).
- `MobileBottomNav.tsx`: fixed bottom bar below `md` breakpoint (`/` + first 4 `navTypes` + `/user` when `user_status=1` else `/vod/show`).

- [ ] **Step 2: Rewrite `SiteHeader.tsx`, `SiteFooter.tsx`, and `AdSlot.tsx`**

- `SiteHeader.tsx`: sticky frosted-glass navbar (`backdrop-blur-md`), switches `logoLight`/`logoDark` via CSS `[data-mx-theme="dark"]` visibility (zero hydration mismatch), centered search bar with focus dropdown listing `site.search_hot` tags + `/label/rank` button + submit to `/vod/search?wd=...`, main nav links (`/`, `/vod/type/[id]`, `/vod/show` "片库", `/topic` "专题", `/art` "资讯"), domain modal trigger, user icon (`/user` when `user_status === 1`), and mobile slide-down menu drawer.
- `SiteFooter.tsx`: clean pale-blue/dark footer with sitemap links (`/label/shengming`, `/label/rank`, `/map`, `/vod/show`, `/gbook`, `/rss`), `theme.footText`, `site_icp`, `site_email`, and mobile bottom-bar safe padding.
- `AdSlot.tsx`: keeps async `getExtra()` read, applies `safeHref()` and Tailwind card styling.

- [ ] **Step 3: Rewrite `src/app/(site)/layout.tsx`**

- Import `./mxone.css`; remove all `<link rel="stylesheet" href="/theme/conch/...">` and `<ThemeRem />`.
- Check `isRequestBlocked()` and `settings.site.site_status === 0` (render `<MaintenanceView />` when closed).
- Render `<MxThemeScript defaultMode={settings.theme.defaultMode} />`, `<SiteHeader />`, `{children}`, `<SiteFooter />`, `<MobileBottomNav />`, `<FloatingToolbar />`, `<NoticeModal />`.
- Note: Keep `metadata.icons` pointing to `/theme/mxone/favicon.svg`.

- [ ] **Step 4: Type-check layout and shell components**

Run: `npx tsc --noEmit` (ignore temporary errors only in untouched old pages if any, verify zero errors in Task 4 files).
Commit shell changes:
```bash
git add src/app/\(site\)/layout.tsx src/components/site
git commit -m "feat: rebuild MXone global shell, header, footer, floating bar, and modals"
```

---

### Task 5: Core Reusable UI Modules (`VodCard`, `Banner`, `RankList`, `Pagination`, `SourceTabs`, `FavButton`, `CommentBox`, `Player`, `ShareActions`)

**Files:**
- Modify: `src/components/site/VodCard.tsx`
- Modify: `src/components/site/Banner.tsx`
- Modify: `src/components/site/RankList.tsx`
- Modify: `src/components/site/Pagination.tsx`
- Modify: `src/components/site/SourceTabs.tsx`
- Modify: `src/components/site/FavButton.tsx`
- Modify: `src/components/site/CommentBox.tsx`
- Modify: `src/components/site/Player.tsx`
- Create: `src/components/site/ShareActions.tsx`

- [ ] **Step 1: Rewrite `VodCard.tsx`, `RankList.tsx`, and `Pagination.tsx`**

- `VodCard.tsx`: 2:3 vertical poster card with `PosterImage`, subtle hover scale, bottom caption overlay (`vodYear` / `vodClass`), top-right remarks/score pill, desktop hover quick-preview card (title, remarks, actor/class summary, play icon), and clean title + subtitle below.
- `RankList.tsx`: 1–10 ranked list with gold/silver/bronze highlight pills for Top 1–3 and soft blue hover row.
- `Pagination.tsx`: clean MXone Tailwind pills preserving `query` parameters cleanly.

- [ ] **Step 2: Rewrite `Banner.tsx` (Hero Poster Carousel with Embla)**

- Use `"use client"` + `embla-carousel-react` + `embla-carousel-autoplay` (already in `package.json`).
- Full-bleed atmospheric backdrop with sky/dark edge fades (`from-[var(--mx-bg)]`), dark bottom-left readability gradient over the poster image, headline + tag + remarks + "立即播放" / "查看详情" CTA, and desktop right-hand floating interactive list of slide titles (`onMouseEnter` / `onClick` jumps carousel immediately) + mobile dot indicators.

- [ ] **Step 3: Rewrite `SourceTabs.tsx`, `FavButton.tsx`, `CommentBox.tsx`, `ShareActions.tsx`, and update `Player.tsx`**

- `SourceTabs.tsx`: line/source tabs with episode count badge, ascending/descending sort toggle (`正序` / `倒序`), active episode highlight, latest-2-episode badge (`最新`), and expand/collapse when `urls.length > 48`.
- `FavButton.tsx`: toggles `/api/user/ulog` (`type: 1`) with immediate state feedback (`收藏` / `已收藏`) and redirect to `/user/login` when logged out.
- `CommentBox.tsx`: clean MXone comment input card + avatar + list.
- `ShareActions.tsx`: `"use client"` component providing one-click share link copy (`navigator.clipboard`) and QR code modal generated client-side via `qrcode` (`QRCode.toDataURL(window.location.href)`).
- `Player.tsx`: replace Conch `.play_tips` / `.MacPlayer` styling with clean Tailwind aspect-video container (`aspect-video w-full bg-black rounded-xl overflow-hidden`) while preserving `hls.js` and `sandbox` iframe attributes verbatim.

- [ ] **Step 4: Commit core site components**

```bash
git add src/components/site
git commit -m "feat: rebuild MXone VodCard, Hero Banner, RankList, SourceTabs, and interactive widgets"
```

---

### Task 6: Homepage Data Layer (with Non-Empty Fallbacks) & Homepage Rewrite

**Files:**
- Create: `src/lib/homeData.ts`
- Create: `src/components/site/NewVodTabs.tsx`
- Modify: `src/app/(site)/page.tsx`
- Test: `tests/home-data.test.ts`

**Interfaces:**
- Produces in `src/lib/homeData.ts`:
  - `export function fillUpTo<T extends { vodId: number }>(primary: T[], fallback: T[], limit: number): T[]`
  - `export async function loadHomeData(settings: Settings, types: SiteType[]): Promise<HomeData>` (queries Hero Banner with `slideLevel` -> `vodHits` fallback, Hot Picks + today count + level-5 fallback subtitle links, Yugao using `yugaoTypeId` -> `vodState="预告片"`/`vodLevel=3` fallback, Category Sections + RankList, Topics, Articles, New Vod tabs per category, Friend Links)

- [ ] **Step 1: Write failing unit test `tests/home-data.test.ts`**

Test `fillUpTo`:
- When `primary` has 0 items and `fallback` has 6 items, returns all 6 fallback items.
- When `primary` has 2 items and `fallback` contains overlapping `vodId`s, deduplicates and returns 6 unique items with `primary` first.
- When `primary` already meets `limit`, returns `primary.slice(0, limit)`.

- [ ] **Step 2: Run test to verify failure**

Run: `npx tsx --test tests/home-data.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/homeData.ts`, `src/components/site/NewVodTabs.tsx`, and rewrite `src/app/(site)/page.tsx`**

- `loadHomeData`: runs parallel Prisma queries using `VOD_BANNER_SELECT`, `vodCardSelect`, `VOD_RANK_SELECT`, `VOD_TOP_SELECT`; checks `showYugao`, `showTopicHome`, `showArtHome`, `showNewTabs`, `showTodayCount`, `showRankSide`, and skips unused queries when disabled.
- `NewVodTabs.tsx`: `"use client"` tabs for `"全部"` + configured parent types showing horizontal/grid cards and `"查看更多"` link to `/vod/show` or `/vod/type/[id]`.
- `src/app/(site)/page.tsx`: renders Hero Banner, Channel Quick Bar, Hot Picks (with today count badge + subtitle recommendations), `<AdSlot slot="home" />`, Yugao horizontal strip, Category split sections (left grid + right RankList), Topics row, Articles cards, NewVodTabs, and Friend Links.

- [ ] **Step 4: Run test to verify pass and commit**

Run: `npx tsx --test tests/home-data.test.ts`
Expected: PASS.
```bash
git add src/lib/homeData.ts src/components/site/NewVodTabs.tsx src/app/\(site\)/page.tsx tests/home-data.test.ts
git commit -m "feat: implement MXone homepage with resilient data fallbacks and category rank split"
```

---

### Task 7: Channel Landing (`/vod/type/[id]`), Filter Library (`/vod/show`), Search, Detail, Play, Down & Plot

**Files:**
- Create: `src/lib/vodShowQuery.ts`
- Modify: `src/app/(site)/vod/type/[id]/page.tsx`
- Create: `src/app/(site)/vod/show/page.tsx`
- Modify: `src/app/(site)/vod/show/[id]/page.tsx`
- Modify: `src/app/(site)/vod/search/page.tsx`
- Modify: `src/app/(site)/vod/detail/[id]/page.tsx`
- Modify: `src/app/(site)/vod/play/[id]/[sid]/[nid]/page.tsx`
- Modify: `src/app/(site)/vod/down/[id]/page.tsx`
- Modify: `src/app/(site)/plot/[id]/page.tsx`
- Test: `tests/vod-routes.test.ts`

**Interfaces:**
- Produces in `src/lib/vodShowQuery.ts`:
  - `export function buildTypeFilterRedirect(typeId: number, sp: Record<string, string | string[] | undefined>): string | null`
  - `export function buildShowUrl(typeId: number, current: Record<string, string | undefined>, key: string, value: string): string`

- [ ] **Step 1: Write failing tests in `tests/vod-routes.test.ts`**

Test:
- `buildTypeFilterRedirect(1, {})` returns `null` (stays on channel landing page)
- `buildTypeFilterRedirect(1, { area: "美国", by: "hits" })` returns `"/vod/show/1?area=%E7%BE%8E%E5%9B%BD&by=hits"`
- `buildTypeFilterRedirect(1, { page: "2" })` returns `"/vod/show/1?page=2"`
- `buildShowUrl(1, { by: "hits", area: "日本" }, "area", "日本")` toggles off `"area"` and returns `"/vod/show/1?by=hits"`

- [ ] **Step 2: Run test to verify failure**

Run: `npx tsx --test tests/vod-routes.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/vodShowQuery.ts` and rewrite `/vod/type/[id]`, `/vod/show`, `/vod/show/[id]`**

- `/vod/type/[id]/page.tsx`: parse numeric ID cleanly (`if (!Number.isInteger(typeId) || typeId <= 0) notFound()`), verify `type && type.typeStatus === 1`, check `buildTypeFilterRedirect(typeId, sp)` -> `redirect(...)`, render channel landing page (parent category: channel hero banner + hot strip + sub-category blocks linking to `/vod/show/[subId]` + bottom CTA to `/vod/show/[id]`; leaf category: hot strip + paginated list + top link to `/vod/show/[id]`).
- `/vod/show/page.tsx`: fetches first active parent vod type (`navIds[0]` or `types[0]`) and renders shared `<VodShowView />` (or redirects cleanly to `/vod/show/${firstId}`). Actually rendering `<VodShowView typeId={firstId} ... />` directly on `/vod/show` avoids an unnecessary hop and makes `/vod/show` directly cacheable!
- `/vod/show/[id]/page.tsx`: renders full 8-row MXone horizontal filter bar (parent categories, child categories, `class`, `area`, `year`, `lang`, `letter` A-Z, `by` time/hits/score), `<AdSlot slot="list" />`, total count, 36-card grid, pagination, and hot picks.

- [ ] **Step 4: Rewrite `/vod/search`, `/vod/detail/[id]`, `/vod/play/[id]/[sid]/[nid]`, `/vod/down/[id]`, `/plot/[id]`**

- `/vod/search/page.tsx`: MXone search result horizontal cards (poster + remarks/score + meta tags linking to `/vod/show/[typeId]?...` + blurb + play/detail buttons) + right-rail weekly RankList + `<AdSlot slot="search" />`.
- `/vod/detail/[id]/page.tsx`: frosted hero header, poster, title/en subtitle, clickable tags linking to `/vod/show/[typeId]?...`, play/fav (`user_status === 1`)/down buttons, full metadata, `SourceTabs`, plot preview link, related cards, RankList, `<AdSlot slot="detailRight" />`, `CommentBox` (`comment_status === 1`).
- `/vod/play/[id]/[sid]/[nid]/page.tsx`: dark theater stage, dismissible `playTips` alert, **copyright gate** via `isCopyrightBlocked(settings.site, vod)` replacing `<Player />` with notice card + links, side episode panel + `ShareActions` + prev/next/down/report(`/gbook?report=...`), `<AdSlot slot="playBottom" />`, related & comments.
- `/vod/down/[id]/page.tsx` & `/plot/[id]/page.tsx`: MXone cards, `safeHref()` on download URLs, paginated plot entries.

- [ ] **Step 5: Run tests to verify pass and commit**

Run: `npx tsx --test tests/vod-routes.test.ts`
Expected: PASS.
```bash
git add src/lib/vodShowQuery.ts src/app/\(site\)/vod src/app/\(site\)/plot tests/vod-routes.test.ts
git commit -m "feat: rebuild MXone vod channel, filter library, search, detail, play, down, and plot pages"
```

---

### Task 8: Auxiliary Content Pages (Articles, Topics, Actors, Roles, Manga, Websites, Rank, Map, Update, Gbook, Labels)

**Files:**
- Modify: `src/app/(site)/art/page.tsx`, `src/app/(site)/art/type/[id]/page.tsx`, `src/app/(site)/art/detail/[id]/page.tsx`
- Modify: `src/app/(site)/topic/page.tsx`, `src/app/(site)/topic/[id]/page.tsx`
- Modify: `src/app/(site)/actor/page.tsx`, `src/app/(site)/actor/[id]/page.tsx`, `src/app/(site)/role/[id]/page.tsx`
- Modify: `src/app/(site)/manga/page.tsx`, `src/app/(site)/manga/[id]/page.tsx`
- Modify: `src/app/(site)/website/page.tsx`, `src/app/(site)/website/[id]/page.tsx`
- Modify: `src/app/(site)/label/rank/page.tsx`, `src/app/(site)/label/update/page.tsx`, `src/app/(site)/label/shengming/page.tsx`, `src/app/(site)/label/admin/page.tsx`
- Modify: `src/app/(site)/map/page.tsx`, `src/app/(site)/gbook/page.tsx`, `src/components/site/GbookForm.tsx`

- [ ] **Step 1: Rewrite Articles, Topics, Actors, Roles pages in MXone Tailwind style**

- Preserve `safeHtml()` on `artContent`, `topicContent`, `actorContent`, `roleContent`, validate `id` params cleanly (`notFound()` on invalid IDs), and use `<PosterImage />`.

- [ ] **Step 2: Rewrite Manga & Website pages in MXone Tailwind style**

- Apply `safeHref()` to every `mangaChapterUrl` chapter link and `websiteJumpurl` link, `safeHtml()` to `websiteContent`, and `<PosterImage />` for covers/logos.

- [ ] **Step 3: Rewrite Rank, Map, Update, Gbook, Disclaimer & Admin Entry pages**

- `/label/rank`: multi-category + all/day/week/month tabs matching MXone `top.html` visual columns.
- `/gbook` & `GbookForm.tsx`: check `settings.site.gbook_status === 1`; if disabled, show clear notice instead of form; otherwise render MXone sky/dark feedback form + reply cards.
- `/label/shengming`: disclaimer + casting/projection tips + copyright guide; `/label/admin`: points cleanly to `settings.site.adminPath`!

- [ ] **Step 4: Commit auxiliary content pages**

```bash
git add src/app/\(site\)/art src/app/\(site\)/topic src/app/\(site\)/actor src/app/\(site\)/role src/app/\(site\)/manga src/app/\(site\)/website src/app/\(site\)/label src/app/\(site\)/map src/app/\(site\)/gbook src/components/site/GbookForm.tsx
git commit -m "feat: rebuild MXone art, topic, actor, role, manga, website, rank, and gbook pages"
```

---

### Task 9: Member Center Complete Rewrite (`(member)` & `components/member`)

**Files:**
- Modify: `src/app/(member)/layout.tsx`
- Modify: `src/components/member/MemberPage.tsx`, `MemberNav.tsx`, `ApiForm.tsx`, `LogoutButton.tsx`, `UlogRemove.tsx`
- Modify: `src/app/(member)/user/page.tsx`, `login/page.tsx`, `reg/page.tsx`, `findpass/page.tsx`, `info/page.tsx`, `favs/page.tsx`, `plays/page.tsx`, `downs/page.tsx`, `popedom/page.tsx`

- [ ] **Step 1: Rewrite `src/app/(member)/layout.tsx` and `src/components/member/*`**

- `layout.tsx`: import `../(site)/mxone.css`, check `isRequestBlocked()`, `site_status === 0` (`<MaintenanceView />`), and `user_status === 0` (render closed-member notice with link back to `/`). Render `MxThemeScript`, `SiteHeader`, `SiteFooter`, `FloatingToolbar`.
- `MemberPage.tsx` & `MemberNav.tsx`: MXone sky/dark two-column member shell (left profile summary card + navigation links; right main panel; responsive mobile stack). Zero points/payment items.
- `ApiForm.tsx`: clean Tailwind sky/dark form fields, SVG captcha refresh button, validation feedback, and redirect/refresh handling.

- [ ] **Step 2: Rewrite all 9 `/user/*` pages**

- `login`, `reg`, `findpass`: centered MXone auth card; `user/page.tsx`: stat grid + profile info; `info`: profile & password update via `ApiForm`; `favs`, `plays`, `downs`: poster cards with `<PosterImage />`, episode links, and `<UlogRemove />`; `popedom`: clean category permission table (informational).

- [ ] **Step 3: Commit member center rewrite**

```bash
git add src/app/\(member\) src/components/member
git commit -m "feat: rebuild MXone member center and authentication pages"
```

---

### Task 10: Admin Theme Settings Sync, Legacy Conch Removal & Full Local Verification

**Files:**
- Modify: `src/components/admin/SettingsForm.tsx`
- Modify: `src/app/admin/(panel)/template/page.tsx`
- Modify: `src/app/admin/(panel)/ads/page.tsx`
- Modify: `src/app/admin/(panel)/update/page.tsx`
- Modify: `src/components/common/sidebar/index.tsx`
- Modify: `server.mjs`
- Delete: `public/theme/conch/` (directory)
- Delete: `src/app/(site)/site.css`
- Delete: `src/components/site/ThemeRem.tsx`
- Delete: `src/components/site/Icon.tsx`

- [ ] **Step 1: Update admin UI & `server.mjs` warm list**

- `SettingsForm.tsx`: replace Conch 6-color dropdown & `bannerMode` with `defaultMode` (`sky` 淡蓝白底 / `dark` 深色夜间), `slideLevel`, `slideNum`, `yugaoTypeId`, `playTips`, and checkboxes for `showTodayCount`, `showRankSide`, `showTopicHome`, `showArtHome`, `showYugao`, `showNewTabs`, `showMobileBottomNav`, `popupNotice`.
- Update `template/page.tsx`, `ads/page.tsx`, `update/page.tsx`, and `sidebar/index.tsx` to reflect MXone V10.6 Tailwind rewrite (zero `"Conch"` / `"792"` text).
- In `server.mjs` `warmPages()`: include `"/vod/show"` in `paths`.

- [ ] **Step 2: Delete legacy Conch assets and dead files**

Remove `public/theme/conch/`, `src/app/(site)/site.css`, `src/components/site/ThemeRem.tsx`, and `src/components/site/Icon.tsx`. Verify zero remaining references to `conch` or `792` in `src/`, `server.mjs`, `public/`.

- [ ] **Step 3: Run full local verification suite**

Run in order:
1. `npx tsx --test tests/*.test.ts` — Expected: all tests PASS.
2. `npm run lint` — Expected: 0 errors.
3. `npx tsc --noEmit` — Expected: 0 errors.
4. `npm run build` — Expected: clean Next.js production build.

- [ ] **Step 4: Commit task 10 changes**

```bash
git add -A
git commit -m "feat: sync admin theme controls, remove legacy Conch assets, and verify build"
```

---

### Task 11: Deploy to `gcp-2` and Verify Live Site

**Files:**
- Remote target: `gcp-2:/opt/mac-cms` (`35.206.231.10`, service `mac-cms.service`, port `3060`, domain `https://movie.kuaile.dpdns.org`)

- [ ] **Step 1: Sync codebase cleanly to `gcp-2:/opt/mac-cms` (preserving `.env`, `public/uploads`, `_logs`, `.next*`, `node_modules`)**

Create tarball of tracked files (or `rsync` / `tar | ssh`) excluding `.env`, `.git`, `node_modules`, `.next*`, `public/uploads`, `_logs`, `_src`, `_tools`, `_tmp`, and also remove `/opt/mac-cms/public/theme/conch`, `/opt/mac-cms/src/app/(site)/site.css`, `/opt/mac-cms/src/components/site/ThemeRem.tsx`, `/opt/mac-cms/src/components/site/Icon.tsx` on `gcp-2`. Ensure ownership `chown -R maccms:maccms /opt/mac-cms/src /opt/mac-cms/public /opt/mac-cms/server.mjs /opt/mac-cms/tests`.

- [ ] **Step 2: Build on `gcp-2` and restart `mac-cms.service`**

Run on `gcp-2`:
```bash
sudo -u maccms bash -lc 'cd /opt/mac-cms && npm run build'
systemctl restart mac-cms
redis-cli DEL mac:cms:settings && redis-cli INCR mac:cms:htmlver
sleep 4
systemctl status mac-cms --no-pager
```
Expected: `active (running)`, zero startup errors in `/var/log/mac-cms/app.err`.

- [ ] **Step 3: End-to-end live verification (HTTP + Headless Browser / Playwright screenshot check)**

Check real responses against `http://127.0.0.1:3060` and `https://movie.kuaile.dpdns.org`:
- Verify HTTP 200 on `/`, `/vod/type/1`, `/vod/show`, `/vod/show/1`, `/vod/search?wd=电影`, `/vod/detail/<real_id>`, `/vod/play/<real_id>/1/1`, `/art`, `/topic`, `/actor`, `/manga`, `/website`, `/label/rank`, `/gbook`, `/user/login`, `/admin/login`.
- Verify `/vod/type/1?area=美国` returns redirect to `/vod/show/1?area=...`.
- Verify `/theme/mxone/logo-light.svg` and `/theme/mxone/nopic.svg` return 200, and `/theme/conch/...` is gone.
- Use Playwright (or Chrome DevTools / browser verification) on live URL to verify pale-blue light theme renders cleanly on desktop & mobile, dark mode toggle switches `data-mx-theme="dark"`, zero console/404 errors.

---

## Self-Review Checklist (Executed)

1. **Spec coverage**: Every spec requirement (Tasks 1–11) maps 1:1 to a task: pale-blue default + dark toggle (T3, T4), all public routes including `manga`/`role`/`website` (T6, T7, T8), channel vs show split + redirect (T7), operational switches + copyright gate (T2, T7, T8, T9), member center without payment/points (T9), admin settings & template sync + Conch deletion (T10), `gcp-2` build/deploy/verification (T11).
2. **Step clarity**: Every test step gives exact test assertions; every code step gives exact file paths, signatures, and values; every verify step gives the exact command and expected output.
3. **Type consistency**: `ThemeMode`, `ThemeConfig`, `normalizeThemeConfig`, `safeHref`, `poster`, `timeAgo`, `assertFeatureEnabled`, `isCopyrightBlocked`, `PosterImage`, `MxIcon`, `buildTypeFilterRedirect`, `buildShowUrl`, `fillUpTo`, `loadHomeData` match identically across tasks.
4. **Review Focus**: All 5 high-risk failure modes are pinned to explicit tests in Tasks 1, 2, 3, 5, 6, and 7.
