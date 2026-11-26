import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ApiForm from "@/components/member/ApiForm";
import MemberPage from "@/components/member/MemberPage";
import { currentUser } from "@/lib/user";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "基本资料" };

export default async function UserInfoPage() {
  const user = await currentUser();
  if (!user) redirect("/user/login");

  return (
    <MemberPage
      title="基本资料"
      subtitle="管理个人资料、密保信息与登录密码"
      action={
        <Link
          href="/user"
          className="mx-pill min-h-9 px-3.5 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          返回概览
        </Link>
      }
    >
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section
          aria-labelledby="profile-info-heading"
          className="rounded-xl border border-mx-border bg-mx-soft/35 p-5 space-y-4"
        >
          <div className="space-y-1 border-b border-mx-border pb-3">
            <h2 id="profile-info-heading" className="text-base sm:text-lg font-bold text-mx-text">
              修改信息
            </h2>
            <p className="text-xs text-mx-muted">
              当前登录账号：<span className="font-semibold text-mx-text">{user.userName}</span>
            </p>
          </div>

          <ApiForm
            action="/api/user/update"
            ariaLabelledBy="profile-info-heading"
            refresh
            successMsg="个人资料已保存"
            submitText="保存资料"
            fields={[
              {
                name: "user_nick_name",
                label: "昵称",
                defaultValue: user.userNickName,
                maxLength: 30,
                placeholder: "请输入显示昵称",
                autoComplete: "nickname",
                enterKeyHint: "next",
              },
              {
                name: "user_email",
                label: "电子邮箱",
                type: "email",
                defaultValue: user.userEmail,
                maxLength: 30,
                hint: "格式如 name@example.com",
                placeholder: "请输入电子邮箱",
                autoComplete: "email",
                disableTextCorrection: true,
                enterKeyHint: "next",
              },
              {
                name: "user_qq",
                label: "QQ 号码",
                defaultValue: user.userQq,
                maxLength: 16,
                inputMode: "numeric",
                placeholder: "选填",
                enterKeyHint: "next",
              },
              {
                name: "user_phone",
                label: "手机号码",
                type: "tel",
                defaultValue: user.userPhone,
                maxLength: 16,
                autoComplete: "tel",
                placeholder: "选填",
                enterKeyHint: "next",
              },
              {
                name: "user_portrait",
                label: "头像链接",
                defaultValue: user.userPortrait,
                maxLength: 100,
                hint: "支持站内相对路径或 http/https 图片链接，最多 100 字符",
                placeholder: "https://example.com/avatar.jpg",
                disableTextCorrection: true,
                enterKeyHint: "next",
              },
              {
                name: "user_question",
                label: "密保问题",
                defaultValue: user.userQuestion,
                maxLength: 255,
                hint: "设置后可用于在「忘记密码」页面重置密码",
                placeholder: "请输入密保问题",
                enterKeyHint: "next",
              },
              {
                name: "user_answer",
                label: "密保答案",
                defaultValue: user.userAnswer,
                maxLength: 255,
                placeholder: "请输入密保答案",
                enterKeyHint: "done",
              },
            ]}
          />
        </section>

        <section
          aria-labelledby="password-update-heading"
          className="rounded-xl border border-mx-border bg-mx-soft/35 p-5 space-y-4 self-start"
        >
          <div className="space-y-1 border-b border-mx-border pb-3">
            <h2 id="password-update-heading" className="text-base sm:text-lg font-bold text-mx-text">
              修改密码
            </h2>
            <p className="text-xs text-mx-muted">
              为了您的账号安全，修改密码前需验证当前原密码
            </p>
          </div>

          <ApiForm
            action="/api/user/update"
            ariaLabelledBy="password-update-heading"
            refresh
            resetOnSuccess
            successMsg="登录密码已更新"
            submitText="更新密码"
            fields={[
              {
                name: "old_pwd",
                label: "原密码",
                type: "password",
                required: true,
                placeholder: "请输入当前使用的密码",
                autoComplete: "current-password",
                enterKeyHint: "next",
              },
              {
                name: "user_pwd",
                label: "新密码",
                type: "password",
                hint: "至少 6 位字符",
                required: true,
                minLength: 6,
                placeholder: "请输入新密码",
                autoComplete: "new-password",
                enterKeyHint: "done",
              },
            ]}
          />
        </section>
      </div>
    </MemberPage>
  );
}
