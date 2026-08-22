"use client";

import { cn, ListBox, Pagination, Select } from "@heroui/react";
import {
  generatePageNumbers,
  type PageEntry,
} from "@web/src/components/ui/pagination/pagination-utils";
import { PAGE_SIZE_OPTIONS } from "@web/src/lib/constants";
import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";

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

const MOBILE_PAGES = 4;
const DESKTOP_PAGES = 5;

const ITEM_BASE =
  "inline-flex h-9 min-w-8 sm:h-10 sm:min-w-10 items-center justify-center rounded-md tabular-nums text-sm transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const STEP_BASE =
  "inline-flex h-9 sm:h-10 items-center justify-center gap-1 rounded-md px-1.5 text-xs transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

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
            scroll={false}
            aria-label={t("PAGINATION.GO_TO_PAGE", { page: entry.value })}
            className={cn(ITEM_BASE, "text-white/40 hover:text-white/80")}
          >
            {entry.value}
          </Link>
        </Pagination.Item>
      ),
    );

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
        {pageCount > 1 && (
          <Pagination className="flex-1 items-center justify-center text-white">
            <Pagination.Content className="w-full flex-nowrap justify-center gap-1 sm:w-auto sm:justify-end sm:gap-2">
              {page > 1 && (
                <Pagination.Item>
                  <Link
                    href={getPageHref(page - 1)}
                    scroll={false}
                    rel="prev"
                    className={cn(STEP_BASE, "text-white/40 hover:text-white")}
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex shrink-0 rtl:rotate-180"
                    >
                      <Pagination.PreviousIcon />
                    </span>
                    <span className="truncate">
                      {t("PAGINATION.PREV_LABEL")}
                    </span>
                  </Link>
                </Pagination.Item>
              )}

              {renderEntries(
                generatePageNumbers(page, pageCount, MOBILE_PAGES),
                "sm:hidden",
              )}
              {renderEntries(
                generatePageNumbers(page, pageCount, DESKTOP_PAGES),
                "hidden sm:inline-flex",
              )}

              {page < pageCount && (
                <Pagination.Item>
                  <Link
                    href={getPageHref(page + 1)}
                    scroll={false}
                    rel="next"
                    className={cn(STEP_BASE, "text-white/40 hover:text-white")}
                  >
                    <span className="truncate">
                      {t("PAGINATION.NEXT_LABEL")}
                    </span>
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
        )}
      </div>
    </div>
  );
}
