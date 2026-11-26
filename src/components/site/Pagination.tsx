import Link from "next/link";
import MxIcon from "./MxIcon";

/**
 * MXone pill pagination bar preserving active filter query parameters.
 */
export default function Pagination({
  page,
  pageCount,
  basePath,
  query = {},
}: {
  page: number;
  pageCount: number;
  basePath: string;
  query?: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;

  const currentPage = Math.min(Math.max(1, page), pageCount);

  const mk = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== "") qs.set(k, v);
    }
    if (p > 1) qs.set("page", String(p));
    const s = qs.toString();
    if (!s) return basePath;
    return `${basePath}${basePath.includes("?") ? "&" : "?"}${s}`;
  };

  const pages: number[] = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(pageCount, currentPage + 2);
  for (let i = start; i <= end; i += 1) pages.push(i);

  const disabledClass =
    "inline-flex min-h-9 items-center justify-center gap-1 rounded-full border border-mx-border bg-mx-soft/40 px-3 text-xs sm:text-sm font-medium text-mx-muted/60 cursor-not-allowed select-none";

  return (
    <nav
      aria-label="分页导航"
      className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-2"
    >
      <p className="text-xs sm:text-sm text-mx-muted">
        第 <span className="font-semibold text-mx-text">{currentPage}</span> / {pageCount} 页
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        {currentPage > 1 ? (
          <Link
            href={mk(currentPage - 1)}
            aria-label="上一页"
            className="mx-pill min-h-9 px-3 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <MxIcon name="chevronLeft" className="h-3.5 w-3.5" />
            <span>上一页</span>
          </Link>
        ) : (
          <span aria-disabled="true" className={disabledClass}>
            <MxIcon name="chevronLeft" className="h-3.5 w-3.5" />
            <span>上一页</span>
          </span>
        )}

        {start > 1 ? (
          <>
            <Link
              href={mk(1)}
              aria-label="第 1 页"
              className="mx-pill min-h-9 min-w-9 px-3 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              1
            </Link>
            {start > 2 ? (
              <span aria-hidden="true" className="px-1 text-sm text-mx-muted">
                …
              </span>
            ) : null}
          </>
        ) : null}

        {pages.map((p) =>
          p === currentPage ? (
            <span
              key={p}
              aria-current="page"
              className="mx-pill-active min-h-9 min-w-9 px-3 text-xs sm:text-sm"
            >
              {p}
            </span>
          ) : (
            <Link
              key={p}
              href={mk(p)}
              aria-label={`第 ${p} 页`}
              className="mx-pill min-h-9 min-w-9 px-3 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              {p}
            </Link>
          ),
        )}

        {end < pageCount ? (
          <>
            {end < pageCount - 1 ? (
              <span aria-hidden="true" className="px-1 text-sm text-mx-muted">
                …
              </span>
            ) : null}
            <Link
              href={mk(pageCount)}
              aria-label={`第 ${pageCount} 页`}
              className="mx-pill min-h-9 min-w-9 px-3 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              {pageCount}
            </Link>
          </>
        ) : null}

        {currentPage < pageCount ? (
          <Link
            href={mk(currentPage + 1)}
            aria-label="下一页"
            className="mx-pill min-h-9 px-3 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
          >
            <span>下一页</span>
            <MxIcon name="chevronRight" className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span aria-disabled="true" className={disabledClass}>
            <span>下一页</span>
            <MxIcon name="chevronRight" className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </nav>
  );
}
