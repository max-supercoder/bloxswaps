"use client";

import { cn, Pagination } from "@heroui/react";
import { generatePageNumbers } from "@web/src/components/ui/pagination/pagination-utils";
import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";

interface BlogPaginationProps {
  page: number;
  totalPages: number;
  basePath: string;
  query?: string;
}

const ITEM_BASE =
  "inline-flex h-9 min-w-9 sm:h-10 sm:min-w-10 items-center justify-center rounded-md tabular-nums transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const STEP_BASE =
  "inline-flex h-9 sm:h-10 w-28 items-center justify-center gap-1 rounded-md px-1.5 text-xs transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export default function BlogPagination({
  page,
  totalPages,
  basePath,
  query,
}: BlogPaginationProps) {
  const t = useTranslations("COMMON");

  if (totalPages <= 1) return null;

  const pageNumbers = generatePageNumbers(page, totalPages);

  const getPageHref = (target: number): Route => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return (qs ? `${basePath}?${qs}` : basePath) as Route;
  };

  return (
    <Pagination className="text-white justify-center items-center pt-12">
      <Pagination.Content className="justify-center gap-1 sm:gap-2 w-full">
        <Pagination.Item>
          {page <= 1 ? (
            <span
              aria-disabled="true"
              className={cn(
                STEP_BASE,
                "text-white/40 opacity-30 cursor-not-allowed",
              )}
            >
              <span
                aria-hidden="true"
                className="inline-flex shrink-0 rtl:rotate-180"
              >
                <Pagination.PreviousIcon />
              </span>
              <span className="truncate">{t("PAGINATION.PREV_LABEL")}</span>
            </span>
          ) : (
            <Link
              href={getPageHref(page - 1)}
              rel="prev"
              className={cn(STEP_BASE, "text-white/40 hover:text-white")}
            >
              <span
                aria-hidden="true"
                className="inline-flex shrink-0 rtl:rotate-180"
              >
                <Pagination.PreviousIcon />
              </span>
              <span className="truncate">{t("PAGINATION.PREV_LABEL")}</span>
            </Link>
          )}
        </Pagination.Item>

        {pageNumbers.map((entry) => {
          const hideOnMobile =
            entry.type === "ellipsis" || entry.value !== page;
          return entry.type === "ellipsis" ? (
            <Pagination.Item
              key={entry.key}
              className={cn(hideOnMobile && "hidden sm:flex")}
            >
              <Pagination.Ellipsis className="text-white/25" />
            </Pagination.Item>
          ) : entry.value === page ? (
            <Pagination.Item key={entry.value}>
              <span
                aria-current="page"
                className={cn(
                  ITEM_BASE,
                  "relative border border-white/8 bg-white/5 text-white font-semibold after:absolute after:inset-x-[28%] after:bottom-0.75 after:h-0.5 after:rounded-full after:bg-accent after:content-['']",
                )}
              >
                {entry.value}
              </span>
            </Pagination.Item>
          ) : (
            <Pagination.Item
              key={entry.value}
              className={cn(hideOnMobile && "hidden sm:flex")}
            >
              <Link
                href={getPageHref(entry.value)}
                aria-label={t("PAGINATION.GO_TO_PAGE", { page: entry.value })}
                className={cn(ITEM_BASE, "text-white/40 hover:text-white/80")}
              >
                {entry.value}
              </Link>
            </Pagination.Item>
          );
        })}

        <Pagination.Item>
          {page >= totalPages ? (
            <span
              aria-disabled="true"
              className={cn(
                STEP_BASE,
                "text-white/40 opacity-30 cursor-not-allowed",
              )}
            >
              <span className="truncate">{t("PAGINATION.NEXT_LABEL")}</span>
              <span
                aria-hidden="true"
                className="inline-flex shrink-0 rtl:rotate-180"
              >
                <Pagination.NextIcon />
              </span>
            </span>
          ) : (
            <Link
              href={getPageHref(page + 1)}
              rel="next"
              className={cn(STEP_BASE, "text-white/40 hover:text-white")}
            >
              <span className="truncate">{t("PAGINATION.NEXT_LABEL")}</span>
              <span
                aria-hidden="true"
                className="inline-flex shrink-0 rtl:rotate-180"
              >
                <Pagination.NextIcon />
              </span>
            </Link>
          )}
        </Pagination.Item>
      </Pagination.Content>
    </Pagination>
  );
}
