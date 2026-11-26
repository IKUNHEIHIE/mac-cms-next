# MXone V10.6 魔改版前台重写与移植设计

日期：2026-11-26  
状态：待用户最终确认（已完成工程可行性与生产库审查）

## 1. 意图与背景

当前项目的前台（`(site)`）与会员中心（`(member)`）基于 792 Conch 主题静态资源构建，视觉陈旧、排版偏紧凑，缺少现代影视站的大图海报轮播、左右榜单分栏和清晰的视觉层次。

本次重构目标是：以用户提供的 **MXone V10.6 魔改版（短视大气海报样式）** 为视觉与功能蓝本，彻底抛弃原版 PHP 模板与老旧的 jQuery/Vue2/混淆 JS 样式体系，使用 **Next.js 16 + React 19 + Tailwind CSS v4 + 自定义 CSS 变量** 从零重写整套用户前台与会员中心；迁移完成后彻底删除旧 Conch 前台代码与静态资源，并将最新版本构建部署至线上服务器 `gcp-2`（`/opt/mac-cms`）。

## 2. 目标、非目标与反目标

### 目标（Goals）
1. **完整重写用户端**：用 Next.js App Router + React 19 重写全部 `(site)` 公共前台与 `(member)` 会员中心页面，保持并适配原有全部可用路由（含 `/manga`、`/role`、`/website`），视觉统一为 MXone 大图海报体系。
2. **默认淡蓝色白底风格 + 夜间模式切换**：首次访问默认呈现代入感清爽的**淡蓝色白底风格**，同时保留右下角一键切换夜间深色模式（`#16161a` 暗黑影院风），并确保在 `server.mjs` 的 Redis 匿名 HTML 缓存开启时无首屏闪烁（FOUC）、不破坏缓存命中率。
3. **分类页与筛选片库拆分 + 常用运维开关接通**：按 MXone 结构拆分频道页 `/vod/type/[id]` 与多条件片库页 `/vod/show/[id]`（及 `/vod/show`），并真正接通闭站维护、会员开关、留言开关、版权拦截等实用后台控制项。
4. **清理历史包袱与旧前台**：彻底删除 Conch（792）相关 CSS/JS/字体/图片（`public/theme/conch/`）及旧前台组件；清理 MXone 原模板中的第三方推广外链、干扰脚本（禁用 F12/右键）与无效资产。
5. **后台设置与模板文档同步**：将后台「主题设置」「模板管理」「广告位说明」「侧栏文案」同步更新为 MXone 对应配置与说明。
6. **生产部署与验收**：将重写后的应用同步到 `gcp-2`（`35.206.231.10`），完成构建、服务重启与 Redis 页面缓存刷新，验证全站页面、播放、登录与接口可用。

### 非目标（Non-Goals）
- 不移植积分、充值卡、订单、支付、VIP 在线购买或推广返利能力（与项目既有架构约束一致）。
- 不保留、不开启 MXone 模板自带的第三方电视直播流页（`/label/live`）与无包体的 App 下载引导页（`/label/app`）。
- 不强制拦截单片访问密码（`vodPwd`）与会员组按分类观影权限（`group.groupType`），`/user/popedom` 延续现有信息展示模式，避免污染匿名页面缓存。
- 不修改管理后台核心架构（NextAdmin）、数据库 Schema（24 张 `mac_*` 表保持不变）以及资源采集/定时任务/CMS v10 对外提供接口（`/api/provide/vod`）。
- 不调整 `_src/` 历史源码归档目录。

### 反目标（Anti-Goals）
- 绝对不引入 MXone 原版 `script.js`（`jsjiami.com.v6` 混淆）、`jquery.js`、`vue.min.js`、`layer.js`、`index.css`（ElementUI 239KB 冗余样式）或任何 `document.onkeydown` 拦截脚本。
- 绝对不打破 `server.mjs` 的匿名页面缓存机制，也不在部署 `gcp-2` 时丢失线上数据库已有配置或导致旧 `conch` 图片路径 404。

## 3. 约束与既有基础设施

1. **样式隔离**：当前根布局 `src/app/layout.tsx` 不导入样式；后台 `src/app/admin/layout.tsx` 独立导入 `@/app/globals.css`（含 NextAdmin / TailGrids 主题变量）。前台 `(site)` 与 `(member)` 必须使用独立样式入口（如 `src/app/(site)/mxone.css`），导入 Tailwind v4 后仅定义前台自有 CSS 变量与工具类，不得修改或污染后台 `globals.css`。
2. **缓存与主题状态**：`server.mjs` 对匿名 GET HTML 按 `host + pathname + search` 在 Redis 中缓存。深/浅色偏好与简/繁字切换必须通过客户端 `localStorage` + 布局顶部同步内联脚本（读取 `localStorage` 与服务端默认配置并设置 `html[data-mx-theme]`）实现，保证不同主题用户的 HTML 响应完全一致、可缓存且无首屏闪烁。
3. **旧配置向后兼容**：实查线上 `gcp-2` 数据库 `mac_setting`，`theme` 行目前存有 `name: "conch"`、`logoB/logoW: "/theme/conch/..."`、`color: "default"` 等旧字段。`src/lib/settings.ts` 读取主题配置时必须对已废弃的 `/theme/conch/` 路径及 `"conch"` 名称自动回退到新默认值，防止线上部署后图标/Logo 破图。
4. **线上数据分布约束**：实查 `gcp-2` 线上 `movie` 库共有 283,697 条有效影片，但 `vod_level = 9 / 5 / 3` 与 `vod_state = '预告片'` 目前均为 `0` 条，而 `type_id = 45`（预告片）有 699 条、`mac_topic` 有 1 条。首页轮播、热播副标题推荐、预告专区必须内置非空兜底查询，严禁因推荐等级为空导致首页空白。
5. **安全基线**：
   - 富文本正文（文章、专题、演员、角色、网址详情）继续经过 `src/lib/sanitize.ts` 的 `safeHtml()` 清洗。
   - 播放器继续复用 `src/components/site/Player.tsx`（`hls.js` + `sandbox` iframe + 自定义节点播放器），保留防 XSS 与 `referrerPolicy="no-referrer"`（所有外链海报同步附加 `referrerPolicy="no-referrer"` 兼容防盗链图片）。
   - 保留 `isRequestBlocked()` 黑名单拦截与登录/评论/留言接口限流与验证码机制。
6. **现有数据查询与 API**：复用 `src/lib/vodQuery.ts`、`src/lib/searchIndex.ts`、`src/lib/maccms.ts`、`src/lib/site.ts`、`src/lib/extraSettings.ts` 与 `/api/user/*`、`/api/comment`、`/api/gbook`、`/api/captcha`。

## 4. 技术方案选型（Approaches）

评估了三种技术路线：

| 方案 | 做法 | 取舍 |
|---|---|---|
| **方案 1：迁移 MXone 原生 CSS + 纯 React 重写 JS** | 把 MXone 8,298 行 `style.css`、`white.css`、`mxhtmlblack.css`、`hdp.css` 放到 `public/` 并新增淡蓝覆盖层，仅用 React 重写交互 | 样式覆盖与旧 CSS 优先级耦合重，全站多处 `#ff2a14` 硬编码需打补丁，不利于长期维护 |
| **方案 2：Tailwind CSS v4 + 自定义 CSS 变量从零重写（已选）** | 抛弃全部 MXone CSS/JS，使用 Tailwind v4 与 CSS Token 从零构建淡蓝白底 & 暗黑两套主题及全部 React 组件 | 代码整洁、CSS 体积小、淡蓝主色与暗黑模式天然通过变量驱动，无历史 CSS 包袱；需细致打磨 PC/移动端排版以体现 MXone 大图海报质感 |
| **方案 3：沿用 MXone 原生 CSS + jQuery/Vue2 脚本** | 直接引入 MXone 的 `mxstatic` 静态文件 | `script.js` 含混淆代码，与 React 19 水合及 Next.js 客户端软导航严重冲突，存在安全风险，直接淘汰 |

**采用方案 2**：结合 Next.js Server Components 与 Tailwind v4，构建高内聚、零冗余、原汁原味呈现 MXone 短视大气海报样式的现代化组件体系。

## 5. 视觉系统与交互设计（已确认决策）

### 5.1 色彩与主题系统（淡蓝色白底默认 + 夜间模式切换）
- **默认模式（`sky` 淡蓝色白底风格）**：
  - 页面主背景：清透淡蓝底（`#f2f7ff` / `#eef5ff` 微妙渐变）
  - 内容卡片/容器/浮层背景：纯白（`#ffffff`）配淡蓝微边框（`#dbe8ff`）与柔和阴影（`rgba(37, 99, 235, 0.08)`）
  - 次级标签/胶囊/筛选底色：浅冰蓝（`#eaf2ff`，hover `#dceaff`）
  - 主品牌强调色：海蓝/天蓝（`#2563eb` / `#1d4ed8`），选中高亮字色 `#1d4ed8`
  - 正文文字：深石板蓝黑（`#1e293b`），次要文字 `#64748b`，弱文字 `#94a3b8`
  - 大图海报轮播遮罩：顶部、底部与左右边缘柔和渐隐到页面淡蓝底色（`#f2f7ff`），海报内部左下角文案区叠加轻量暗色半透明渐隐层保证白字可读性
- **夜间模式（`dark`，复用 MXone 暗黑影院质感）**：
  - 页面主背景 `#16161a`，卡片/胶囊 `#25252b`，次级悬停 `#2e2e36`
  - 强调色 `#3b82f6`，正文 `rgba(255,255,255,0.88)`，次要 `rgba(255,255,255,0.6)`
  - 大图轮播四周遮罩渐隐至 `#16161a`
- **切换方式**：
  - 通过 `html[data-mx-theme="sky" | "dark"]` 控制 CSS 变量；
  - 首次加载由布局内联脚本根据 `localStorage.getItem("mxone_theme")` 决定（未设置时采用后台配置 `theme.defaultMode`，默认为 `"sky"`）。

### 5.2 全局壳层与通用交互
1. **顶部导航栏（Header）**：
   - 桌面端吸顶毛玻璃导航：左侧站点 Logo + 标语，中间搜索框（点击弹出热门搜索词浮层、提交跳转 `/vod/search?wd=...`，右侧附带排行榜快捷入口），右侧主分类导航（首页 + 配置的导航分类 `/vod/type/[id]` + 全部分类片库 `/vod/show` + 专题/资讯/留言入口 + 会员入口 + 备用网址弹窗触发）。
   - 移动端顶部精简：Logo + 搜索框/搜索按钮 + 全部分类抽屉按钮 + 会员按钮。
   - 播放页/内页在移动端保留清晰的返回与标题栏。
2. **底部区域（Footer）**：
   - 站点简化 Logo、Sitemap 快捷导航（免责声明/版权、排行榜、最新更新、片库、RSS、站点地图）、站点说明与版权声明、ICP/统计信息，移动端底部预留防遮挡高度。
3. **移动端底部固定导航栏（Bottom Bar）**：
   - `md` 以下屏幕展示：首页 + 前 4 个主分类（如电影/电视剧/综艺/动漫）+ 会员/更多入口（支持后台开关 `showMobileBottomNav`）。
4. **右下角悬浮工具栏（Floating Toolbar）**：
   - 置顶按钮（滚动超过阈值显示）、日/夜主题切换按钮、简/繁中文切换按钮（客户端轻量转换文本节点并记忆到 `localStorage`）、留言板快捷入口、专题快捷入口（可折叠展开）。
5. **弹窗公告与备用域名弹窗**：
   - **弹窗公告**（由 `popupNotice` 与 `theme.notice` 共用控制，工程拍板）：当 `popupNotice === 1` 且 `notice` 非空时，首次会话弹出 MXone 公告框（点击“我记住啦”按文本摘要写入 `localStorage` 不再重复弹出），同时隐藏占位的页内横幅公告条；当 `popupNotice === 0` 且 `notice` 非空时，改为在首页顶部展示一条简洁的页内公告条。
   - **备用域名弹窗**：点击顶部“网址”入口弹出当前主站与后台配置的备用域名（`extra.domain`），支持一键复制。
6. **通用影片卡片（`VodCard`）**：
   - 还原 MXone 竖版海报卡片：
     - 海报图（`referrerPolicy="no-referrer"` + 优雅加载占位与失败兜底 `/theme/mxone/nopic.svg`）；
     - 底部状态角标（年份/分类/地区），右上角状态徽章（独家推荐/热播/预告等）；
     - 桌面端鼠标悬停浮现精简信息浮层（片名、主演标签、剧情简介、播放图标）；
     - 卡片下方展示片名与备注/集数。

### 5.3 页面与路由映射（含现有保留页面）

#### 公共前台 `src/app/(site)/`
1. **首页 `/`**：
   - **大图海报轮播（Hero Banner）**（工程拍板：聚焦影片海报且不与下方专题重复）：基于 `embla-carousel-react` 实现全宽大气海报滑动与右侧推荐列表联动（PC 悬停/点击切图，移动端指示点与标题）。数据源优先查询 `vodLevel = slideLevel`（默认 `9`）的影片，若不足 `slideNum`（默认 `6`）条，则按 `vodHits` 降序自动补齐有效海报影片（确保线上无 `level=9` 时同样饱满）。不将 `Topic` 混入轮播，专题统一在下方专题区块展示；自定义外部广告幻灯片不在后台额外造编辑器，广告统一复用既有 `AdSlot`。
   - **频道快捷导航条**：展示主分类快速入口 + 热门标签 + 右侧快捷入口（会员中心 `/user`、片库 `/vod/show`、排行榜 `/label/rank`）。
   - **最新热播区块**：标题 + 副标题推荐文字链（优先取 `vodLevel = 5` 的 6 部影片，不足时用 `vodHitsWeek` 降序补齐）+ 右侧「今日更新 X 部」统计 + 12/16 部最新/热播影片网格。
   - **全局/首页广告位 (`AdSlot`)**：兼容现有 `home` 广告位配置。
   - **预告/即将上映区块（`showYugao`）**：横向滑动海报卡片；数据源优先查询 `yugaoTypeId`（默认 `45` 预告片，线上已有 699 部），若该分类无数据则回退查询 `vodState = "预告片"` 或 `vodLevel = 3`。
   - **主分类区块（循环 `categoryHomeIds`，默认电影/电视剧/综艺/动漫）**：桌面端采用 **MXone 左右分栏**——左侧主网格（`homeNum` 部最新影片 + 更多按钮直达 `/vod/type/[id]`），右侧边栏为该分类月榜/总榜（Top 1–3 高亮徽章 + 排名 1–10）。
   - **专题区块（`showTopicHome`）**、**影视资讯区块（`showArtHome`）**、**最新影片多分类 Tab 切换区块（`showNewTabs`）**、**友情链接**。
2. **频道引导页 `/vod/type/[id]`（已确认选项 A）**：
   - 若 URL 带有筛选 query 参数（`by`、`class`、`area`、`year`、`lang`、`letter`、`page` 任一存在），**服务端直接 `redirect` 到 `/vod/show/[id]?...`**，确保旧筛选外链或书签无缝可用。
   - 未带筛选参数时作为 **MXone 频道首页**：
     - 当该分类为一级分类且有子分类时：展示本频道海报轮播/热播推荐条 + 按子分类逐行陈列的横向/网格精选区块（每块“更多”直达 `/vod/show/[subTypeId]`）+ 底部「进入全部片库筛选」CTA 直达 `/vod/show/[id]`。
     - 当无子分类（二级分类或独立一级分类如体育）时：展示本分类最新影片网格 + 分页 + 顶部快捷跳转 `/vod/show/[id]` 筛选。
3. **多条件片库筛选页 `/vod/show` 与 `/vod/show/[id]`（已确认选项 A）**：
   - `/vod/show`（无 `[id]`）：默认选取第一个启用中的一级视频分类（或 `navIds[0]`）渲染全站片库，顶部第一行可直接切换全部一级分类片库。
   - `/vod/show/[id]`：顶部完整 MXone 横向滚动筛选矩阵（一级分类片库切换、当前子分类、剧情 `class`、地区 `area`、年份 `year`、语言 `lang`、字母 `letter`、排序 `time/hits/score`）+ 筛选页广告位 (`list` slot) + 结果总数 + 36 条海报网格 + 分页 + 同类热播推荐。
   - **全站链接对齐**：`VodDetailPage` / `VodPlayPage` 的年份/地区/类型胶囊标签、首页「片库」入口与最新区块「查看更多」均指向 `/vod/show/...`；主导航栏分类入口指向 `/vod/type/[id]`。`server.mjs` `warmPages()` 继续预热 `/vod/type/1..4,36` 并可加入 `/vod/show`。
4. **搜索页 `/vod/search` & `/search`**：
   - 顶部搜索框 + 热门搜索词；左侧主栏展示搜索结果数量与横向图文卡片列表（海报 + 评分/备注 + 分类/年份/地区 + 导演/主演/简介 + 立即播放/查看详情按钮，复用现有 `searchVodIds` 全文索引）；右侧展示周榜/热播榜。
5. **影片详情页 `/vod/detail/[id]`**：
   - 顶部剧照虚化背景 + 海报封面 + 片名/英文副标题 + 类型/年份/地区胶囊标签 + 立即播放主按钮 + 收藏按钮（`FavButton`，在 `user_status=1` 时显示）+ 下载按钮（有 `vodDownFrom` 时显示）；导演、主演、上映时间、相对更新时间、连载/备注、评分及豆瓣快速检索外链。
   - 选集播放区（`SourceTabs`）：线路切换下拉/Tab + 剧集正序/倒序切换 + 剧集网格（高亮最新 2 集角标）。
   - 分集剧情入口（`vodPlot === 1` 时展示预览与跳转 `/plot/[id]`）、相关影片推荐、热播榜、右侧详情广告位（`detailRight`）与评论区（`CommentBox`，受 `comment_status` 控制）。
6. **播放页 `/vod/play/[id]/[sid]/[nid]`**：
   - 深色影院级沉浸播控区：顶部可关闭滚动提示条（优先读取后台 `playTips`）+ 核心播放器（复用 `Player.tsx`，保留 `hls.js`、sandbox iframe 与自定义播放器逻辑）+ 右侧选集面板（桌面端左右并排，移动端置于下方；支持切换线路、正/倒序排序与当前集数高亮）。
   - **版权拦截（已确认选项 A）**：当 `settings.site.copyright_status === 1` 或 `vod.vodCopyright === 1` 时，播放器位置不渲染 `<Player />`，改为展示版权拦截提示框（显示 `settings.site.copyright_notice` 与返回详情/首页按钮）。
   - 播放器下方互动条：上一集/下一集、手机扫码观看二维码弹窗（用 `qrcode` 生成）、直达下载、一键复制分享文案、报错反馈直达 `/gbook?report=[id]`；底部展示剧情简介、播放页广告位（`playBottom`）、相关推荐、排行榜与评论区。
7. **下载页 `/vod/down/[id]`** & **分集剧情页 `/plot/[id]`**：
   - 按 MXone 卡片容器重绘下载线路与资源链接列表（支持复制链接）及分集剧情分页列表。
8. **资讯、专题、演员、角色、漫画、网址导航（方案 A 全量兼容）**：
   - `/art`、`/art/type/[id]`、`/art/detail/[id]`：MXone 资讯卡片与阅读排版（左右分栏：左侧资讯正文/列表，右侧热门资讯/相关影片推荐），正文经过 `safeHtml`。
   - `/topic`、`/topic/[id]`：MXone 横幅大卡片专题列表 + 专题详情头部横幅与关联影片网格。
   - `/actor`、`/actor/[id]` & `/role/[id]`：MXone 演员风采卡片网格、演员个人档案与参演作品关联；角色档案复用同套卡片与关联样式。
   - `/manga`、`/manga/[id]` & `/website`、`/website/[id]`：保留全部路由并使用 MXone 淡蓝卡片、筛选胶囊、阅读详情与站点导航卡片重写，确保视觉 100% 统一。
9. **辅助功能页**：
   - `/label/rank`（总榜/月榜/周榜/日榜多栏榜单）、`/label/update` & `/map`（最新更新时间线/分页片库）、`/gbook`（留言反馈与站长回复卡片，受 `gbook_status` 控制，支持播放页报错预填）、`/label/shengming`（免责声明/版权与投屏帮助）、`/label/admin`（管理入口引导页）。

#### 后台运维开关接入（已确认选项 A）
- **`site_status === 0`**：在 `(site)` 与 `(member)` 布局顶层渲染全站维护提示页面（返回 503 或维护页视图，管理后台 `/admin` 与 `/api/admin/*` 不受影响）。
- **`user_status === 0`**：全站隐藏会员中心、登录与收藏入口；访问 `/user/*` 跳转到首页并阻止注册/登录接口（返回 403 提示会员系统已关闭）。
- **`gbook_status === 0`**：`/gbook` 隐藏/禁用留言提交表单，且 `POST /api/gbook` 校验 `settings.site.gbook_status === 1`，关闭时返回 403。
- **`comment_status === 0`**：详情与播放页隐藏评论框，且 `POST /api/comment` 同步校验 `settings.site.comment_status === 1`（现有 API 补全服务端校验）。
- **`copyright_status === 1` / `vod.vodCopyright === 1`**：播放页拦截 `<Player />` 并显示 `copyright_notice`。
- **`vodPwd` 与 `group.groupType`**：保持现状不做强拦截。

#### 会员中心 `src/app/(member)/user/`
- 沿用现有认证 Cookie、`/api/user/*` 接口与验证码机制，以 MXone 淡蓝卡片/暗黑兼容样式彻底重写：
  - **独立鉴权页 `/user/login`、`/user/reg`、`/user/findpass`**：居中淡蓝白卡表单（账号、密码、图形验证码刷新、错误提示、首页/注册/找回互跳）。
  - **会员面板壳层（`MemberPage`）**：桌面端左侧个人名片（头像首字母/默认图、用户名、会员组徽章、剩余期限）+ 菜单导航（基本资料、修改密码/资料、我的收藏、观看记录、下载记录、权限说明、退出登录），右侧主内容区；移动端适配折叠菜单与卡片。
  - **无支付/积分项**：严格只展示会员资料、收藏管理、观看记录、下载记录与分类观看权限表。

### 5.4 后台主题设置与配置模型扩展 (`src/lib/settings.ts` + 后台管理页)
- **移除 Conch 专属项**：`SettingsForm.tsx` 移除 `color`（6 色下拉）与 `bannerMode`。
- **更新 `ThemeConfig` 模型（向后兼容迁移）**：
  - `name`: 默认 `"mxone"`（读取到 `"conch"` 自动规范为 `"mxone"`）
  - `defaultMode`: `"sky" | "dark"`（默认 `"sky"`，即淡蓝色白底风格）
  - `logoLight` / `logoDark`（兼容旧 `logoB` / `logoW`，遇到 `/theme/conch/...` 旧路径或空值时自动回退至 `/theme/mxone/logo-light.svg` / `/theme/mxone/logo-dark.svg`）
  - `banner`（0/1）、`slideLevel`（默认 `9`）、`slideNum`（默认 `6`）
  - `hotTitle`（默认 `"最新热播"`）、`hotNum`（默认 `12`）、`homeNum`（默认 `12`）
  - `navIds`、`categoryHomeIds`、`articleTypeId`、`yugaoTypeId`（默认 `45`）、`playlink`、`comments`
  - 新增开关与文案：`showTodayCount`（1/0，默认 1）、`showRankSide`（1/0，默认 1）、`showTopicHome`（1/0，默认 1）、`showArtHome`（1/0，默认 1）、`showYugao`（1/0，默认 1）、`showNewTabs`（1/0，默认 1）、`showMobileBottomNav`（1/0，默认 1）、`popupNotice`（1/0，默认 1）、`notice`、`footText`、`playTips`
- 同步更新：
  - [src/components/admin/SettingsForm.tsx](file:///d:/admin/desktop/qoder/ys/MAC%20CMS/src/components/admin/SettingsForm.tsx)（改为 MXone 主题设置表单）
  - [src/app/admin/(panel)/template/page.tsx](file:///d:/admin/desktop/qoder/ys/MAC%20CMS/src/app/admin/(panel)/template/page.tsx)（更新为 MXone V10.6 Tailwind 重写版页面对照，含 `/vod/type/[id]` 与 `/vod/show/[id]` 说明）
  - [src/app/admin/(panel)/ads/page.tsx](file:///d:/admin/desktop/qoder/ys/MAC%20CMS/src/app/admin/(panel)/ads/page.tsx)、[update/page.tsx](file:///d:/admin/desktop/qoder/ys/MAC%20CMS/src/app/admin/(panel)/update/page.tsx)、[src/components/common/sidebar/index.tsx](file:///d:/admin/desktop/qoder/ys/MAC%20CMS/src/components/common/sidebar/index.tsx)（去除 `792 Conch` 字样）。

### 5.5 静态资源迁移与旧前台清理
- **新增资源目录 `public/theme/mxone/`**：放置精简后的静态资产（`logo-light.svg`、`logo-dark.svg`、`nopic.svg`、`favicon.svg`/`png`、可选弹窗小插画 SVG），全站图标采用内联 SVG 组件，无字体文件依赖。
- **彻底删除旧前台**：
  - 删除 `public/theme/conch/` 整个目录；
  - 删除 `src/app/(site)/site.css`、`src/components/site/ThemeRem.tsx`、`src/components/site/Icon.tsx`（替换为新 SVG 图标组件）、以及旧 Conch 专属脚本/组件；
  - 更新 `src/lib/maccms.ts` 中 `poster()` 默认兜底图路径为 `/theme/mxone/nopic.svg`。

## 6. 线上部署方案（`gcp-2`）

已核查 `gcp-2`（`35.206.231.10`）当前环境：
- 运行目录：`/opt/mac-cms`（属主 `maccms:maccms`）
- 进程管理：`systemd` 服务 `mac-cms.service`（运行 `node /opt/mac-cms/server.mjs`，监听 `3060` 端口，Nginx 反代域名 `movie.kuaile.dpdns.org`）
- 依赖服务：`mysqld.service` 与 `redis.service`

部署流程：
1. 本地执行 `npm run lint`、`npx tsc --noEmit` 与 `npm run build` 确认全量构建通过，并本地验证关键页面渲染、淡蓝白底与夜间切换及交互无控制台错误。
2. 保留 `gcp-2` 线上 `.env`、`public/uploads`、`_logs` 与数据库数据不动；同步代码变更、清理线上残留的 `public/theme/conch` 及已删旧文件。
3. 在 `gcp-2` 上以正确权限执行 `npm run build`（或确认依赖无新增则跳过重装），重启 `systemctl restart mac-cms`。
4. 递增 Redis HTML 缓存版本并等待启动预热完成，通过真实 HTTP 请求与浏览器检查首页、频道页、片库页、搜索、详情、播放、会员页及管理后台均返回 200 且呈现淡蓝色白底 MXone 新风格。

## 7. 留给实施规划与构建者的空间

1. 具体文件拆分与目录组织方式（如将 SVG 图标、轮播、筛选栏、排行榜、悬浮工具条拆分为哪些小组件）。
2. Tailwind v4 精确像素尺寸、断点栅格列数（如 `grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8`）及动效细节（悬停缩放、浮层渐显、平滑滚动）。
3. 是否补充一个轻量的只读搜索联想接口（如 `GET /api/vod/suggest?wd=...`），或在前端先使用热门搜索词联想；若补充需沿用 `isRequestBlocked()` 与参数长度限制，并保持 `server.mjs` 对 `/api/*` 不走 HTML 缓存。
4. 自动化与浏览器冒烟验收脚本设计。
