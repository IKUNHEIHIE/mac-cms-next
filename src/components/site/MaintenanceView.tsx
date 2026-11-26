import MxIcon from "./MxIcon";

export type MaintenanceViewProps = {
  siteName: string;
  notice?: string;
  email?: string;
  mode?: "maintenance" | "blocked";
};

function isSafeEmail(email: string | undefined): email is string {
  return Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));
}

/**
 * Full-viewport centered status card rendered when the site is in maintenance mode
 * or the incoming client IP is blocked.
 */
export default function MaintenanceView({
  siteName,
  notice,
  email,
  mode = "maintenance",
}: MaintenanceViewProps) {
  const isBlocked = mode === "blocked";
  const badgeLabel = isBlocked ? "访问受限" : "站点维护中";
  const fallbackMessage = isBlocked
    ? "您的访问已被限制，如有疑问请联系站点管理员。"
    : "站点正在维护升级中，请稍后再试。";
  const message = notice?.trim() || fallbackMessage;

  return (
    <div className="min-h-screen flex items-center justify-center bg-mx-bg px-4 py-12 text-mx-text">
      <section
        aria-labelledby="mx-maintenance-title"
        className="mx-card w-full max-w-lg p-8 sm:p-10 text-center space-y-5"
      >
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-mx-border bg-mx-soft text-mx-accent">
          <MxIcon name={isBlocked ? "flag" : "info"} className="h-7 w-7" />
        </div>

        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-semibold text-mx-accent">
            {badgeLabel}
          </span>
          <h1
            id="mx-maintenance-title"
            className="text-2xl font-bold tracking-tight text-mx-text text-balance"
          >
            {siteName || "影视站点"}
          </h1>
        </div>

        <p className="text-sm sm:text-base leading-relaxed text-mx-muted whitespace-pre-line">
          {message}
        </p>

        {isSafeEmail(email) ? (
          <div className="pt-2 border-t border-mx-border text-xs sm:text-sm text-mx-muted">
            <span>联系邮箱：</span>
            <a
              href={`mailto:${email.trim()}`}
              className="font-medium text-mx-accent hover:text-mx-accent-hover underline underline-offset-4"
            >
              {email.trim()}
            </a>
          </div>
        ) : null}
      </section>
    </div>
  );
}
