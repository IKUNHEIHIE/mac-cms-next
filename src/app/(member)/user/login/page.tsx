import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ApiForm from "@/components/member/ApiForm";
import MxIcon from "@/components/site/MxIcon";
import { getExtra } from "@/lib/extraSettings";
import { buildAuthHref, resolveMemberRedirect } from "@/lib/memberCenter";
import { currentUser } from "@/lib/user";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "会员登录" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[]; next?: string | string[] }>;
}) {
  const [sp, extra, user] = await Promise.all([
    searchParams,
    getExtra(),
    currentUser(),
  ]);
  const redirectTarget = resolveMemberRedirect(sp, "/user");
  if (user) {
    redirect(redirectTarget);
  }

  return (
    <div className="mx-container py-8 sm:py-14 flex justify-center">
      <section
        aria-labelledby="login-heading"
        className="mx-card w-full max-w-md p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-2 text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-mx-border bg-mx-soft text-mx-accent">
            <MxIcon name="user" className="h-6 w-6" />
          </div>
          <h1 id="login-heading" className="text-xl sm:text-2xl font-bold text-mx-text">
            会员登录
          </h1>
          <p className="text-xs sm:text-sm text-mx-muted">
            登录后可同步收藏片单、观看历史与下载记录
          </p>
        </div>

        <ApiForm
          action="/api/user/login"
          ariaLabelledBy="login-heading"
          captcha={Number(extra.captcha.enabled) === 1}
          redirect={redirectTarget}
          successMsg="登录成功，正在跳转…"
          submitText="立即登录"
          fields={[
            {
              name: "user_name",
              label: "账号",
              placeholder: "请输入登录账号",
              required: true,
              autoComplete: "username",
              disableTextCorrection: true,
              enterKeyHint: "next",
            },
            {
              name: "user_pwd",
              label: "密码",
              type: "password",
              placeholder: "请输入登录密码",
              required: true,
              autoComplete: "current-password",
              enterKeyHint: Number(extra.captcha.enabled) === 1 ? "next" : "done",
            },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mx-border pt-4 text-xs sm:text-sm">
          <Link
            href={buildAuthHref("/user/reg", redirectTarget)}
            className="font-medium text-mx-accent hover:text-mx-accent-hover transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            注册新账号
          </Link>
          <div className="flex items-center gap-3 text-mx-muted">
            <Link
              href="/user/findpass"
              className="hover:text-mx-accent transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              忘记密码
            </Link>
            <span aria-hidden="true">·</span>
            <Link
              href="/"
              className="hover:text-mx-accent transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              返回首页
            </Link>
          </div>
        </div>

        <p className="rounded-xl border border-mx-border bg-mx-soft/60 px-3.5 py-2.5 text-center text-xs text-mx-muted">
          演示账号：<span className="font-semibold text-mx-text">demo</span> /{" "}
          <span className="font-semibold text-mx-text">demo123</span>
        </p>
      </section>
    </div>
  );
}
