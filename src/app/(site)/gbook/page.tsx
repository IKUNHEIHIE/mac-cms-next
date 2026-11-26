import type { Metadata } from "next";
import Link from "next/link";
import GbookForm from "@/components/site/GbookForm";
import MxIcon from "@/components/site/MxIcon";
import Pagination from "@/components/site/Pagination";
import VodBreadcrumbs from "@/components/site/VodBreadcrumbs";
import {
  buildGbookReportPrefill,
  parseInt32Id,
  parsePageQuery,
} from "@/lib/auxContent";
import { prisma } from "@/lib/db";
import { fmtTime, timeAgo } from "@/lib/maccms";
import { getSiteContext } from "@/lib/site";
import { firstQueryValue } from "@/lib/vodShowQuery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "留言求片与报错反馈" };

export default async function GbookPage({
  searchParams,
}: {
  searchParams: Promise<{ report?: string | string[]; page?: string | string[] }>;
}) {
  const sp = await searchParams;
  const page = parsePageQuery(sp.page);
  const size = 20;
  const reportRaw = firstQueryValue(sp.report);
  const reportVodId = parseInt32Id(reportRaw);

  const [{ settings }, reportedVod, total, list] = await Promise.all([
    getSiteContext(),
    reportVodId
      ? prisma.vod.findFirst({
          where: { vodId: reportVodId, vodStatus: 1 },
          select: { vodName: true },
        })
      : Promise.resolve(null),
    prisma.gbook.count({ where: { gbookStatus: 1 } }),
    prisma.gbook.findMany({
      where: { gbookStatus: 1 },
      orderBy: { gbookTime: "desc" },
      skip: (page - 1) * size,
      take: size,
    }),
  ]);

  const gbookEnabled = Number(settings.site.gbook_status) === 1;
  const defaultContent = buildGbookReportPrefill(reportRaw, reportedVod?.vodName);
  const pageCount = Math.max(1, Math.ceil(total / size));

  return (
    <div className="mx-container space-y-6 py-5 sm:py-6">
      <VodBreadcrumbs
        items={[
          { label: "首页", href: "/" },
          { label: "留言反馈", href: "/gbook" },
        ]}
      />

      <section className="mx-card p-5 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-mx-text">
            <MxIcon name="comment" className="h-6 w-6 text-mx-accent" />
            <span>留言求片与报错反馈</span>
          </h1>
          <span className="rounded-full border border-mx-border bg-mx-soft px-3 py-1 text-xs font-medium text-mx-accent tabular-nums">
            共 {total} 条留言
          </span>
        </div>
        <p className="text-xs sm:text-sm text-mx-muted">
          欢迎反馈播放失效线路、缺失剧集或提交想看的影片名称，我们会尽快处理回复。
        </p>
      </section>

      {gbookEnabled ? (
        <GbookForm key={defaultContent} defaultContent={defaultContent} />
      ) : (
        <section className="mx-card border-amber-500/30 bg-amber-500/10 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300">
              <MxIcon name="info" className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-mx-text">留言功能已关闭</h2>
              <p className="text-xs sm:text-sm text-mx-muted">
                管理员暂未开放新留言提交，您仍可浏览历史反馈与站长回复记录。
              </p>
            </div>
          </div>
          <Link href="/" className="mx-pill shrink-0 px-4 py-2 text-xs sm:text-sm">
            返回首页
          </Link>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-mx-text">
            <MxIcon name="clock" className="h-5 w-5 text-mx-accent" />
            <span>留言列表</span>
          </h2>
          <span className="text-xs text-mx-muted tabular-nums">
            第 {Math.min(page, pageCount)} / {pageCount} 页
          </span>
        </div>

        {list.length === 0 ? (
          <div className="mx-card py-12 px-4 text-center text-sm text-mx-muted">
            暂无留言记录，快来抢先发言吧。
          </div>
        ) : (
          <ul className="space-y-3.5">
            {list.map((g) => (
              <li key={g.gbookId} className="mx-card p-4 sm:p-5 space-y-3 list-none">
                <div className="flex items-start gap-3">
                  <div
                    aria-hidden="true"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-mx-border bg-mx-soft text-sm font-bold text-mx-accent"
                  >
                    {g.gbookName?.trim().slice(0, 1) || "客"}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-mx-text">
                        {g.gbookName || "游客"}
                      </span>
                      <time
                        dateTime={fmtTime(g.gbookTime, true)}
                        suppressHydrationWarning
                        className="text-xs text-mx-muted"
                      >
                        {timeAgo(g.gbookTime)}（{fmtTime(g.gbookTime, true)}）
                      </time>
                    </div>
                    <p className="break-words whitespace-pre-wrap text-sm leading-relaxed text-mx-text">
                      {g.gbookContent}
                    </p>
                  </div>
                </div>

                {g.gbookReply?.trim() ? (
                  <div className="ml-0 sm:ml-12 rounded-xl border border-mx-border bg-mx-soft/75 p-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-mx-accent">
                        <MxIcon name="check" className="h-3.5 w-3.5" />
                        <span>站长回复</span>
                      </span>
                      {g.gbookReplyTime > 0 ? (
                        <time
                          dateTime={fmtTime(g.gbookReplyTime, true)}
                          suppressHydrationWarning
                          className="text-[11px] text-mx-muted"
                        >
                          {timeAgo(g.gbookReplyTime)}
                        </time>
                      ) : null}
                    </div>
                    <p className="break-words whitespace-pre-wrap text-sm leading-relaxed text-mx-text">
                      {g.gbookReply}
                    </p>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <Pagination
          page={page}
          pageCount={pageCount}
          basePath="/gbook"
          query={reportRaw ? { report: reportRaw } : undefined}
        />
      </section>
    </div>
  );
}
