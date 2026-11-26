import Link from "next/link";
import MxIcon from "./MxIcon";

export type BreadcrumbItem = {
  label: string;
  href: string;
};

/**
 * Accessible breadcrumb navigation trail using `<nav aria-label="面包屑导航">`
 * and `<ol>` with `aria-current="page"` on the current page link.
 */
export default function VodBreadcrumbs({
  items,
  className,
}: {
  items: BreadcrumbItem[];
  className?: string;
}) {
  if (!items.length) return null;

  return (
    <nav aria-label="面包屑导航" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
        {items.map((item, idx) => {
          const isCurrent = idx === items.length - 1;
          return (
            <li key={`${item.href}-${idx}`} className="inline-flex min-w-0 items-center gap-1.5">
              {idx > 0 ? (
                <MxIcon name="chevronRight" className="h-3.5 w-3.5 text-mx-muted/65" />
              ) : null}
              <Link
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                className={[
                  "max-w-[16rem] truncate rounded px-1 py-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent",
                  isCurrent
                    ? "font-semibold text-mx-text"
                    : "text-mx-muted hover:text-mx-accent hover:underline underline-offset-4",
                ].join(" ")}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
