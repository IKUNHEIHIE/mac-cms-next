import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import Providers from "@/app/providers";
import { Toaster } from "@/components/ui/sonner";
import "@/app/admin/shadcn-admin.css";

export const metadata: Metadata = {
  title: { default: "MAC CMS 管理后台", template: "%s | MAC CMS 管理后台" },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <Providers>
        <div className="min-h-svh w-full bg-background text-foreground antialiased">
          {children}
        </div>
      </Providers>
      <Toaster duration={4000} />
    </ThemeProvider>
  );
}
