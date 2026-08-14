"use client";

import { cn, ListBox, Pagination, Select } from "@heroui/react";
import { generatePageNumbers } from "@web/src/components/ui/pagination/pagination-utils";
import { PAGE_SIZE_OPTIONS } from "@web/src/lib/constants";
import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

type Props = {
  page: number;
  pageCount: number;
  pageSize: number;
  pagedCount: number;
  filteredCount: number;
  getPageHref: (page: number) => Route;
  onPageSizeChange: (size: number) => void;
  pageSizeOptions?: readonly number[];
};

export default function PaginationFooter(props: Props) {
  const {
    page,
    pageCount,
    pageSize,
    pagedCount,
    filteredCount,
    getPageHref,
    onPageSizeChange,
    pageSizeOptions = PAGE_SIZE_OPTIONS,
  } = props;
  const showPageSizeSelector = pageSizeOptions.length > 1;
  const t = useTranslations("COMMON");
  const pageNumbers = useMemo(
    () => generatePageNumbers(page, pageCount),
    [page, pageCount],
  );

  const stepBase =
    "inline-flex h-9 sm:h-10 items-center justify-center gap-1 rounded-md px-2.5 text-xs";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      <p className="text-white/45 tabular-nums tracking-tight">
        {t("PAGINATION.SHOWING_RANGE", {
          start: (page - 1) * pageSize + (pagedCount > 0 ? 1 : 0),
          end: (page - 1) * pageSize + pagedCount,
          total: filteredCount,
        })}
      </p>
      <div className="flex items-center gap-2 sm:gap-3 sm:justify-end">
        {showPageSizeSelector && (
          <Select
            aria-label={t("PAGINATION.ROWS_PER_PAGE")}
            className="w-28 shrink-0"
            value={String(pageSize)}
            selectionMode="single"
            variant="secondary"
            onChange={(key) => {
              const selectedKey = Array.isArray(key) ? key[0] : key;
              const selected = String(selectedKey ?? pageSize);
              const v = parseInt(selected, 10);
              onPageSizeChange(Number.isFinite(v) ? v : 50);
            }}
          >
            <Select.Trigger className="flex h-8 items-center gap-1.5 rounded-lg border border-white/8 bg-white/5 px-2.5 text-white transition-colors data-[hover=true]:bg-white/[0.07] data-[hover=true]:border-white/12 data-[focus-visible=true]:ring-0 data-[focus=true]:border-accent/50 data-[focus=true]:bg-white/8">
              <Select.Value className="text-white text-xs whitespace-nowrap" />
              <Select.Indicator className="text-white/60" />
            </Select.Trigger>
            <Select.Popover className="border border-white/8 bg-overlay text-white rounded-lg">
              <ListBox className="text-white">
                {pageSizeOptions.map((n) => (
                  <ListBox.Item
                    key={n}
                    id={String(n)}
                    textValue={t("PAGINATION.ROWS_LABEL", { count: n })}
                  >
                    {t("PAGINATION.ROWS_LABEL", { count: n })}
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        )}
        <Pagination className="text-white flex-1">
          <Pagination.Content className="w-full justify-between gap-1 sm:w-auto sm:justify-end sm:gap-2">
            <Pagination.Item>
              {page <= 1 ? (
                <span
                  aria-disabled="true"
                  className={cn(
                    stepBase,
                    "text-white/40 opacity-30 cursor-not-allowed",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex rtl:rotate-180"
                  >
                    <Pagination.PreviousIcon />
                  </span>
                  {t("PAGINATION.PREV_LABEL")}
                </span>
              ) : (
                <Link
                  href={getPageHref(page - 1)}
                  scroll={false}
                  rel="prev"
                  className={cn(
                    stepBase,
                    "text-white/40 transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex rtl:rotate-180"
                  >
                    <Pagination.PreviousIcon />
                  </span>
                  {t("PAGINATION.PREV_LABEL")}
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
                <Pagination.Item
                  key={entry.value}
                  className={cn(hideOnMobile && "hidden sm:flex")}
                >
                  <span
                    aria-current="page"
                    className="relative inline-flex h-9 min-w-9 sm:h-10 sm:min-w-10 items-center justify-center rounded-md border border-white/8 bg-white/5 text-white font-semibold tabular-nums after:absolute after:inset-x-[28%] after:bottom-0.75 after:h-0.5 after:rounded-full after:bg-accent after:content-['']"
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
                    scroll={false}
                    aria-label={t("PAGINATION.GO_TO_PAGE", {
                      page: entry.value,
                    })}
                    className="inline-flex h-9 min-w-9 sm:h-10 sm:min-w-10 items-center justify-center rounded-md text-white/40 tabular-nums transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] hover:text-white/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {entry.value}
                  </Link>
                </Pagination.Item>
              );
            })}
            <Pagination.Item>
              {page >= pageCount ? (
                <span
                  aria-disabled="true"
                  className={cn(
                    stepBase,
                    "text-white/40 opacity-30 cursor-not-allowed",
                  )}
                >
                  {t("PAGINATION.NEXT_LABEL")}
                  <span
                    aria-hidden="true"
                    className="inline-flex rtl:rotate-180"
                  >
                    <Pagination.NextIcon />
                  </span>
                </span>
              ) : (
                <Link
                  href={getPageHref(page + 1)}
                  scroll={false}
                  rel="next"
                  className={cn(
                    stepBase,
                    "text-white/40 transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  )}
                >
                  {t("PAGINATION.NEXT_LABEL")}
                  <span
                    aria-hidden="true"
                    className="inline-flex rtl:rotate-180"
                  >
                    <Pagination.NextIcon />
                  </span>
                </Link>
              )}
            </Pagination.Item>
          </Pagination.Content>
        </Pagination>
      </div>
    </div>
  );
}
