"use client";

import { ListBox, Pagination, Select } from "@heroui/react";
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

  const selectTriggerClassName =
    "flex h-10 items-center rounded-lg border border-white/8 bg-white/5 text-white transition-colors data-[hover=true]:bg-white/[0.07] data-[hover=true]:border-white/12 data-[focus-visible=true]:ring-0 data-[focus=true]:border-accent/50 data-[focus=true]:bg-white/8";
  const selectValueClassName = "text-white";
  const selectIndicatorClassName = "text-white/60";
  const selectPopoverClassName = "border border-white/8 bg-overlay text-white";
  const listBoxClassName = "text-white";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      <p className="text-white/45 tabular-nums tracking-tight">
        {t("PAGINATION.SHOWING_RANGE", {
          start: (page - 1) * pageSize + (pagedCount > 0 ? 1 : 0),
          end: (page - 1) * pageSize + pagedCount,
          total: filteredCount,
        })}
      </p>
      <div className="flex items-center gap-3 flex-col sm:flex-row">
        {showPageSizeSelector && (
          <Select
            aria-label={t("PAGINATION.ROWS_PER_PAGE")}
            className="w-full sm:w-36"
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
            <Select.Trigger className={selectTriggerClassName}>
              <Select.Value className={selectValueClassName} />
              <Select.Indicator className={selectIndicatorClassName} />
            </Select.Trigger>
            <Select.Popover className={selectPopoverClassName}>
              <ListBox className={listBoxClassName}>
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
        <Pagination className="text-white">
          <Pagination.Content className="gap-2">
            <Pagination.Item>
              {page <= 1 ? (
                <span
                  aria-disabled="true"
                  className="inline-flex h-10 min-w-10 items-center justify-center rounded-md text-white/40 opacity-30 cursor-not-allowed rtl:rotate-180"
                >
                  <Pagination.PreviousIcon />
                </span>
              ) : (
                <Link
                  href={getPageHref(page - 1)}
                  scroll={false}
                  rel="prev"
                  aria-label={t("PAGINATION.PREVIOUS")}
                  className="inline-flex h-10 min-w-10 items-center justify-center rounded-md text-white/40 transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent rtl:rotate-180"
                >
                  <Pagination.PreviousIcon />
                </Link>
              )}
            </Pagination.Item>
            {pageNumbers.map((entry) =>
              entry.type === "ellipsis" ? (
                <Pagination.Item key={entry.key}>
                  <Pagination.Ellipsis className="text-white/25" />
                </Pagination.Item>
              ) : entry.value === page ? (
                <Pagination.Item key={entry.value}>
                  <span
                    aria-current="page"
                    className="relative inline-flex h-10 min-w-10 items-center justify-center rounded-md border border-white/8 bg-white/5 text-white font-semibold tabular-nums after:absolute after:inset-x-[28%] after:bottom-0.75 after:h-0.5 after:rounded-full after:bg-accent after:content-['']"
                  >
                    {entry.value}
                  </span>
                </Pagination.Item>
              ) : (
                <Pagination.Item key={entry.value}>
                  <Link
                    href={getPageHref(entry.value)}
                    scroll={false}
                    aria-label={t("PAGINATION.GO_TO_PAGE", {
                      page: entry.value,
                    })}
                    className="inline-flex h-10 min-w-10 items-center justify-center rounded-md text-white/40 tabular-nums transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] hover:text-white/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {entry.value}
                  </Link>
                </Pagination.Item>
              ),
            )}
            <Pagination.Item>
              {page >= pageCount ? (
                <span
                  aria-disabled="true"
                  className="inline-flex h-10 min-w-10 items-center justify-center rounded-md text-white/40 opacity-30 cursor-not-allowed rtl:rotate-180"
                >
                  <Pagination.NextIcon />
                </span>
              ) : (
                <Link
                  href={getPageHref(page + 1)}
                  scroll={false}
                  rel="next"
                  aria-label={t("PAGINATION.NEXT")}
                  className="inline-flex h-10 min-w-10 items-center justify-center rounded-md text-white/40 transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent rtl:rotate-180"
                >
                  <Pagination.NextIcon />
                </Link>
              )}
            </Pagination.Item>
          </Pagination.Content>
        </Pagination>
      </div>
    </div>
  );
}
