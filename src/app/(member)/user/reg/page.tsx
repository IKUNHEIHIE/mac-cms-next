import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ApiForm from "@/components/member/ApiForm";
import MxIcon from "@/components/site/MxIcon";
import { getExtra } from "@/lib/extraSettings";
import { buildAuthHref, resolveMemberRedirect } from "@/lib/memberCenter";
import { currentUser } from "@/lib/user";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "注册会员" };

export default async function RegPage({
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
    <div className="mx-container py-8 sm:py-12 flex justify-center">
      <section
        aria-labelledby="reg-heading"
        className="mx-card w-full max-w-lg p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-2 text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-mx-border bg-mx-soft text-mx-accent">
            <MxIcon name="user" className="h-6 w-6" />
          </div>
          <h1 id="reg-heading" className="text-xl sm:text-2xl font-bold text-mx-text">
            注册会员
          </h1>
          <p className="text-xs sm:text-sm text-mx-muted">
            创建专属账号，随时保存影片收藏与播放进度
          </p>
        </div>

        <ApiForm
          action="/api/user/register"
          ariaLabelledBy="reg-heading"
          captcha={Number(extra.captcha.enabled) === 1}
          redirect={redirectTarget}
          successMsg="注册成功，正在跳转…"
          submitText="立即注册"
          fields={[
            {
              name: "user_name",
              label: "账号",
              hint: "3-30 位字母、数字、中文或 @ . _ - 字符",
              placeholder: "请输入账号",
              required: true,
              minLength: 3,
              maxLength: 30,
              pattern: "[\\w\\u4e00-\\u9fa5@.-]{3,30}",
              patternMessage: "账号需为 3-30 位字母、数字、中文或 @ . _ - 字符",
              autoComplete: "username",
              disableTextCorrection: true,
              enterKeyHint: "next",
            },
            {
              name: "user_pwd",
              label: "密码",
              type: "password",
              hint: "至少 6 位字符",
              placeholder: "请设置登录密码",
              required: true,
              minLength: 6,
              autoComplete: "new-password",
              enterKeyHint: "next",
            },
            {
              name: "user_pwd2",
              label: "确认密码",
              type: "password",
              placeholder: "请再次输入密码",
              required: true,
              minLength: 6,
              matchField: "user_pwd",
              matchMessage: "两次输入的密码不一致",
              autoComplete: "new-password",
              enterKeyHint: "next",
            },
            {
              name: "user_email",
              label: "邮箱（选填）",
              type: "email",
              hint: "格式如 name@example.com",
              placeholder: "选填，用于联系",
              autoComplete: "email",
              disableTextCorrection: true,
              enterKeyHint: "next",
            },
            {
              name: "user_question",
              label: "密保问题（选填）",
              hint: "设置密保问题与答案后可用于自助找回密码",
              placeholder: "例如：我最喜欢的一部电影",
              maxLength: 255,
              enterKeyHint: "next",
            },
            {
              name: "user_answer",
              label: "密保答案（选填）",
              placeholder: "请填写对应的密保答案",
              maxLength: 255,
              enterKeyHint: Number(extra.captcha.enabled) === 1 ? "next" : "done",
            },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mx-border pt-4 text-xs sm:text-sm">
          <Link
            href={buildAuthHref("/user/login", redirectTarget)}
            className="font-medium text-mx-accent hover:text-mx-accent-hover transition-colors rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            已有账号，去登录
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
