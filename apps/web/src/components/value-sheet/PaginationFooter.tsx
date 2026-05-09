"use client";

import { ListBox, Pagination, Select } from "@heroui/react";
import { generatePageNumbers } from "@web/src/components/ui/pagination/pagination-utils";
import { PAGE_SIZE_OPTIONS } from "@web/src/lib/constants";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

type Props = {
  page: number;
  pageCount: number;
  pageSize: number;
  pagedCount: number;
  filteredCount: number;
  onPageChange: (page: number) => void;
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
    onPageChange,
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
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-white/60">
      <div>
        {t("PAGINATION.SHOWING_RANGE", {
          start: (page - 1) * pageSize + (pagedCount > 0 ? 1 : 0),
          end: (page - 1) * pageSize + pagedCount,
          total: filteredCount,
        })}
      </div>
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
          <Pagination.Content className="gap-1">
            <Pagination.Item>
              <Pagination.Previous
                className="rounded-lg bg-white/5 border border-white/8 text-white/70 transition-colors hover:bg-white/[0.07] hover:border-white/15 hover:text-white data-[disabled=true]:opacity-50 data-[disabled=true]:cursor-not-allowed"
                isDisabled={page <= 1}
                onPress={() => onPageChange(Math.max(1, page - 1))}
              >
                <Pagination.PreviousIcon />
              </Pagination.Previous>
            </Pagination.Item>
            {pageNumbers.map((entry) =>
              entry.type === "ellipsis" ? (
                <Pagination.Item key={entry.key}>
                  <Pagination.Ellipsis />
                </Pagination.Item>
              ) : (
                <Pagination.Item key={entry.value}>
                  <Pagination.Link
                    className={
                      entry.value === page
                        ? "rounded-lg bg-accent/10 ring-1 ring-accent/50 text-white"
                        : "rounded-lg bg-white/5 border border-white/8 text-white/70 transition-colors hover:bg-white/[0.07] hover:border-white/15 hover:text-white"
                    }
                    isActive={entry.value === page}
                    onPress={() => onPageChange(entry.value)}
                  >
                    {entry.value}
                  </Pagination.Link>
                </Pagination.Item>
              ),
            )}
            <Pagination.Item>
              <Pagination.Next
                className="rounded-lg bg-white/5 border border-white/8 text-white/70 transition-colors hover:bg-white/[0.07] hover:border-white/15 hover:text-white data-[disabled=true]:opacity-50 data-[disabled=true]:cursor-not-allowed"
                isDisabled={page >= pageCount}
                onPress={() => onPageChange(Math.min(pageCount, page + 1))}
              >
                <Pagination.NextIcon />
              </Pagination.Next>
            </Pagination.Item>
          </Pagination.Content>
        </Pagination>
      </div>
    </div>
  );
}
