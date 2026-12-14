import Link from "next/link";
import { Logo } from "@/assets/logo";
import AdminLoginForm from "@/components/admin/AdminLoginForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "后台登录" };

export default async function AdminLoginPage() {
  const { site } = await getSettings();
  return (
    <div className="container grid min-h-svh max-w-none items-center justify-center bg-background">
      <div className="mx-auto flex w-full max-w-[420px] flex-col justify-center space-y-2 py-8 sm:p-8">
        <div className="mb-4 flex items-center justify-center gap-2">
          <Logo className="size-6" />
          <h1 className="text-xl font-medium tracking-tight">{site.site_name || "MAC CMS"} 管理后台</h1>
        </div>
        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="text-lg tracking-tight">管理员登录</CardTitle>
            <CardDescription>
              请输入管理员账号和密码进入后台控制台
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AdminLoginForm adminPath={site.adminPath} />
          </CardContent>
          <CardFooter className="justify-center">
            <Link
              href="/"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
            >
              ← 返回网站首页
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
