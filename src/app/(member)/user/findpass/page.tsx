import type { Metadata } from "next";
import Link from "next/link";
import ApiForm from "@/components/member/ApiForm";
import MxIcon from "@/components/site/MxIcon";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "找回密码" };

export default function FindpassPage() {
  return (
    <div className="mx-container py-8 sm:py-14 flex justify-center">
      <section
        aria-labelledby="findpass-heading"
        className="mx-card w-full max-w-md p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-2 text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-mx-border bg-mx-soft text-mx-accent">
            <MxIcon name="info" className="h-6 w-6" />
          </div>
          <h1 id="findpass-heading" className="text-xl sm:text-2xl font-bold text-mx-text">
            找回密码
          </h1>
          <p className="text-xs sm:text-sm text-mx-muted">
            验证注册时设置的密保答案后即可重置登录密码
          </p>
        </div>

        <ApiForm
          action="/api/user/findpass"
          ariaLabelledBy="findpass-heading"
          redirect="/user/login"
          successMsg="密码已重置，正在前往登录…"
          submitText="重置密码"
          fields={[
            {
              name: "user_name",
              label: "账号",
              placeholder: "请输入需要找回的账号",
              required: true,
              autoComplete: "username",
              disableTextCorrection: true,
              enterKeyHint: "next",
            },
            {
              name: "user_answer",
              label: "密保答案",
              hint: "若未设置密保问题，请联系站点管理员协助重置",
              placeholder: "请输入密保答案",
              required: true,
              enterKeyHint: "next",
            },
            {
              name: "user_pwd",
              label: "新密码",
              type: "password",
              hint: "至少 6 位字符",
              placeholder: "请输入新密码",
              required: true,
              minLength: 6,
              autoComplete: "new-password",
              enterKeyHint: "done",
            },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mx-border pt-4 text-xs sm:text-sm">
          <Link
            href="/user/login"
            className="font-medium text-mx-accent hover:text-mx-accent-hover transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            返回登录
          </Link>
          <Link
            href="/"
            className="text-mx-muted hover:text-mx-accent transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            返回首页
          </Link>
        </div>
      </section>
    </div>
  );
}
