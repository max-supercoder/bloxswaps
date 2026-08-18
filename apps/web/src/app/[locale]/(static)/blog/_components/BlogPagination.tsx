"use client";

import { cn, Pagination } from "@heroui/react";
import {
  generatePageNumbers,
  type PageEntry,
} from "@web/src/components/ui/pagination/pagination-utils";
import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";

interface BlogPaginationProps {
  page: number;
  totalPages: number;
  basePath: string;
  query?: string;
}

const MOBILE_PAGES = 4;
const DESKTOP_PAGES = 5;

const ITEM_BASE =
  "inline-flex h-9 min-w-8 sm:h-10 sm:min-w-10 items-center justify-center rounded-md tabular-nums text-sm transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const STEP_BASE =
  "inline-flex h-9 sm:h-10 items-center justify-center gap-1 rounded-md px-1.5 text-xs transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export default function BlogPagination({
  page,
  totalPages,
  basePath,
  query,
}: BlogPaginationProps) {
  const t = useTranslations("COMMON");

  if (totalPages <= 1) return null;

  const getPageHref = (target: number): Route => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return (qs ? `${basePath}?${qs}` : basePath) as Route;
  };

  const renderEntries = (entries: PageEntry[], visibility: string) =>
    entries.map((entry) =>
      entry.type === "ellipsis" ? (
        <Pagination.Item key={entry.key} className={visibility}>
          <Pagination.Ellipsis className="w-auto min-w-5 text-white/25 sm:min-w-9" />
        </Pagination.Item>
      ) : entry.value === page ? (
        <Pagination.Item key={entry.value} className={visibility}>
          <span
            aria-current="page"
            className={cn(
              ITEM_BASE,
              "relative border border-white/8 bg-white/5 font-semibold text-white after:absolute after:inset-x-[28%] after:bottom-0.75 after:h-0.5 after:rounded-full after:bg-accent after:content-['']",
            )}
          >
            {entry.value}
          </span>
        </Pagination.Item>
      ) : (
        <Pagination.Item key={entry.value} className={visibility}>
          <Link
            href={getPageHref(entry.value)}
            aria-label={t("PAGINATION.GO_TO_PAGE", { page: entry.value })}
            className={cn(ITEM_BASE, "text-white/40 hover:text-white/80")}
          >
            {entry.value}
          </Link>
        </Pagination.Item>
      ),
    );

  return (
    <Pagination className="items-center justify-center pt-12 text-white">
      <Pagination.Content className="w-full flex-nowrap justify-center gap-1 sm:gap-2">
        {page > 1 && (
          <Pagination.Item>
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
          </Pagination.Item>
        )}

        {renderEntries(
          generatePageNumbers(page, totalPages, MOBILE_PAGES),
          "sm:hidden",
        )}
        {renderEntries(
          generatePageNumbers(page, totalPages, DESKTOP_PAGES),
          "hidden sm:inline-flex",
        )}

        {page < totalPages && (
          <Pagination.Item>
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
          </Pagination.Item>
        )}
      </Pagination.Content>
    </Pagination>
  );
}
