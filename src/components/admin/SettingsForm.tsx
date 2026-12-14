"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const NATIVE_SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30";

type Settings = {
  site: Record<string, unknown>;
  theme: Record<string, unknown>;
};

type FieldDef = {
  key: string;
  label: string;
  type?: "text" | "number" | "textarea" | "select";
  placeholder?: string;
  options?: { value: string; label: string }[];
};

const SITE_FIELDS: FieldDef[] = [
  { key: "site_name", label: "网站名称" },
  { key: "site_url", label: "网站地址" },
  { key: "adminPath", label: "后台访问路径" },
  { key: "site_keywords", label: "SEO 关键词" },
  { key: "site_description", label: "SEO 描述", type: "textarea" },
  { key: "site_email", label: "联系邮箱" },
  { key: "site_qq", label: "客服 QQ" },
  { key: "site_icp", label: "ICP 备案号" },
  { key: "search_hot", label: "热门搜索词", type: "textarea" },
  { key: "copyright_notice", label: "版权提示", type: "textarea" },
];

const SWITCHES: FieldDef[] = [
  { key: "site_status", label: "网站开放" },
  { key: "comment_status", label: "开启评论" },
  { key: "gbook_status", label: "开启留言" },
  { key: "user_status", label: "开启会员中心" },
  { key: "copyright_status", label: "版权拦截" },
];

const THEME_FIELDS: FieldDef[] = [
  {
    key: "defaultMode",
    label: "默认外观模式",
    type: "select",
    options: [
      { value: "sky", label: "淡蓝白底（Sky）" },
      { value: "dark", label: "深色夜间（Dark）" },
    ],
  },
  { key: "kfQq", label: "主题客服 QQ" },
  { key: "logoLight", label: "浅色模式 Logo", placeholder: "/theme/mxone/logo-light.svg" },
  { key: "logoDark", label: "深色模式 Logo", placeholder: "/theme/mxone/logo-dark.svg" },
  { key: "hotTitle", label: "首页热门标题" },
  { key: "hotNum", label: "热门数量", type: "number" },
  { key: "homeNum", label: "分类展示数量", type: "number" },
  { key: "slideLevel", label: "轮播推荐等级（1–9）", type: "number" },
  { key: "slideNum", label: "轮播展示数量", type: "number" },
  { key: "articleTypeId", label: "资讯分类 ID", type: "number" },
  { key: "yugaoTypeId", label: "预告片分类 ID", type: "number" },
  { key: "notice", label: "首页公告", type: "textarea" },
  { key: "playTips", label: "播放页提示", type: "textarea" },
  { key: "footText", label: "页脚说明", type: "textarea" },
];

const THEME_SWITCHES: FieldDef[] = [
  { key: "banner", label: "开启首页轮播" },
  { key: "showTodayCount", label: "显示今日更新数" },
  { key: "showRankSide", label: "显示侧边排行榜" },
  { key: "showTopicHome", label: "首页显示专题" },
  { key: "showArtHome", label: "首页显示资讯" },
  { key: "showYugao", label: "首页显示预告片" },
  { key: "showNewTabs", label: "首页显示新片速递" },
  { key: "showMobileBottomNav", label: "显示移动端底栏" },
  { key: "popupNotice", label: "首页弹窗公告" },
  { key: "playAd", label: "开启播放页广告" },
  { key: "comments", label: "开启前台评论区" },
];

function parseIdList(raw: string): number[] {
  return raw
    .split(/[,，]/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

export default function SettingsForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [site, setSite] = useState<Record<string, unknown>>(settings.site);
  const [theme, setTheme] = useState<Record<string, unknown>>(() => {
    const t = settings.theme;
    const defaultMode = t.defaultMode === "dark" || t.darkMode === true ? "dark" : "sky";
    const logoLight =
      typeof t.logoLight === "string" && t.logoLight
        ? t.logoLight
        : typeof t.logoB === "string" && t.logoB
          ? t.logoB
          : "/theme/mxone/logo-light.svg";
    const logoDark =
      typeof t.logoDark === "string" && t.logoDark
        ? t.logoDark
        : typeof t.logoW === "string" && t.logoW
          ? t.logoW
          : "/theme/mxone/logo-dark.svg";
    return {
      ...t,
      name: typeof t.name === "string" && t.name && t.name !== "conch" ? t.name : "mxone",
      defaultMode,
      logoLight,
      logoDark,
    };
  });
  const [navIdsInput, setNavIdsInput] = useState(() =>
    Array.isArray(settings.theme.navIds) ? (settings.theme.navIds as number[]).join(",") : "",
  );
  const [homeIdsInput, setHomeIdsInput] = useState(() =>
    Array.isArray(settings.theme.categoryHomeIds) ? (settings.theme.categoryHomeIds as number[]).join(",") : "",
  );
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  const renderControl = (obj: Record<string, unknown>, setObj: (v: Record<string, unknown>) => void, f: FieldDef) => {
    const v = obj[f.key];
    if (f.type === "select") {
      return (
        <select
          value={String(v ?? "")}
          onChange={(e) => setObj({ ...obj, [f.key]: e.target.value })}
          className={NATIVE_SELECT_CLASS}
        >
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }
    if (f.type === "textarea") {
      return (
        <Textarea
          rows={3}
          value={String(v ?? "")}
          placeholder={f.placeholder}
          onChange={(e) => setObj({ ...obj, [f.key]: e.target.value })}
        />
      );
    }
    return (
      <Input
        type={f.type === "number" ? "number" : "text"}
        value={String(v ?? "")}
        placeholder={f.placeholder}
        onChange={(e) => setObj({ ...obj, [f.key]: f.type === "number" ? Number(e.target.value) : e.target.value })}
      />
    );
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const defaultMode = theme.defaultMode === "dark" ? "dark" : "sky";
      const logoLight = String(theme.logoLight ?? "").trim();
      const logoDark = String(theme.logoDark ?? "").trim();
      const payloadTheme = {
        ...theme,
        name: typeof theme.name === "string" && theme.name && theme.name !== "conch" ? theme.name : "mxone",
        defaultMode,
        darkMode: defaultMode === "dark",
        logoLight,
        logoDark,
        logoB: logoLight,
        logoW: logoDark,
        navIds: parseIdList(navIdsInput),
        categoryHomeIds: parseIdList(homeIdsInput),
      };
      const res = await fetch("/api/admin/setting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ site, theme: payloadTheme }),
      });
      const data = await res.json();
      if (!res.ok || data.code === 0) throw new Error(data.msg || "保存失败");
      setOk(true);
      const nextPath = typeof data.site?.adminPath === "string" ? data.site.adminPath : null;
      if (nextPath && nextPath !== String(settings.site.adminPath || "/admin")) {
        const text = `已保存，后台新地址：${nextPath}，即将跳转`;
        setMsg(text);
        toast.success(text);
        setTimeout(() => window.location.assign(nextPath), 900);
        return;
      }
      setMsg("已保存，前台刷新后生效");
      toast.success("系统设置已保存");
      router.refresh();
    } catch (err) {
      setOk(false);
      const text = err instanceof Error ? err.message : "保存失败";
      setMsg(text);
      toast.error(text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>站点设置</CardTitle>
          <CardDescription>
            后台访问路径使用 2–32 位字母、数字、下划线或短横线（如 /my-admin），修改后旧地址会自动跳转。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {SITE_FIELDS.map((f) => (
              <div key={f.key} className="grid gap-2">
                <Label>{f.label}</Label>
                {renderControl(site, setSite, f)}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
            {SWITCHES.map((f) => (
              <label key={f.key} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm">
                <span>{f.label}</span>
                <Switch
                  checked={Number(site[f.key]) === 1}
                  onCheckedChange={(checked) => setSite({ ...site, [f.key]: checked ? 1 : 0 })}
                />
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>前台主题（MXone V10.6）</CardTitle>
          <CardDescription>配置前台外观模式、首页栏目展示和模块开关</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {THEME_FIELDS.map((f) => (
              <div key={f.key} className="grid gap-2">
                <Label>{f.label}</Label>
                {renderControl(theme, setTheme, f)}
              </div>
            ))}
            <div className="grid gap-2">
              <Label>导航分类 ID（逗号分隔）</Label>
              <Input
                value={navIdsInput}
                onChange={(e) => {
                  setNavIdsInput(e.target.value);
                  setTheme({ ...theme, navIds: parseIdList(e.target.value) });
                }}
              />
            </div>
            <div className="grid gap-2">
              <Label>首页分类 ID（逗号分隔）</Label>
              <Input
                value={homeIdsInput}
                onChange={(e) => {
                  setHomeIdsInput(e.target.value);
                  setTheme({ ...theme, categoryHomeIds: parseIdList(e.target.value) });
                }}
              />
            </div>
            <div className="grid gap-2">
              <Label>播放按钮直达播放页</Label>
              <select
                value={String(theme.playlink ?? 0)}
                onChange={(e) => setTheme({ ...theme, playlink: Number(e.target.value) })}
                className={NATIVE_SELECT_CLASS}
              >
                <option value="0">否（进入详情页）</option>
                <option value="1">是（直接播放）</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
            {THEME_SWITCHES.map((f) => (
              <label key={f.key} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm">
                <span>{f.label}</span>
                <Switch
                  checked={Number(theme[f.key]) === 1}
                  onCheckedChange={(checked) => setTheme({ ...theme, [f.key]: checked ? 1 : 0 })}
                />
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-4">
        <Button type="submit" disabled={busy}>
          {busy ? "保存中…" : "保存设置"}
        </Button>
        {msg ? <span className={`text-sm ${ok ? "text-emerald-600" : "text-destructive"}`}>{msg}</span> : null}
      </div>
    </form>
  );
}
