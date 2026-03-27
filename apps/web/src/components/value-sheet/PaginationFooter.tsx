"use client";

import { ListBox, Pagination, Select } from "@heroui/react";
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
};

type PageEntry =
  | { type: "page"; value: number }
  | { type: "ellipsis"; key: string };

function generatePageNumbers(page: number, pageCount: number): PageEntry[] {
  if (pageCount <= 7)
    return Array.from({ length: pageCount }, (_, i) => ({
      type: "page" as const,
      value: i + 1,
    }));
  const pages: PageEntry[] = [{ type: "page", value: 1 }];
  if (page > 3) pages.push({ type: "ellipsis", key: "start-ellipsis" });
  const start = Math.max(2, page - 1);
  const end = Math.min(pageCount - 1, page + 1);
  for (let i = start; i <= end; i++) pages.push({ type: "page", value: i });
  if (page < pageCount - 2)
    pages.push({ type: "ellipsis", key: "end-ellipsis" });
  if (pageCount > 1) pages.push({ type: "page", value: pageCount });
  return pages;
}

export default function PaginationFooter(props: Props) {
  const {
    page,
    pageCount,
    pageSize,
    pagedCount,
    filteredCount,
    onPageChange,
    onPageSizeChange,
  } = props;
  const t = useTranslations("COMMON");
  const pageNumbers = useMemo(
    () => generatePageNumbers(page, pageCount),
    [page, pageCount],
  );

  const selectTriggerClassName =
    "flex h-10 items-center rounded-md border border-[#FFFFFF14] bg-[#191D29B3] text-white transition-colors data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80]";
  const selectValueClassName = "text-white";
  const selectIndicatorClassName = "text-white/60";
  const selectPopoverClassName =
    "border border-[#FFFFFF12] bg-[#0B0F17] text-white";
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
              {PAGE_SIZE_OPTIONS.map((n) => (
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
        <Pagination className="text-white">
          <Pagination.Content className="gap-1">
            <Pagination.Item>
              <Pagination.Previous
                className="rounded-md bg-[#191D29B3] border border-[#FFFFFF14] text-white/70 hover:border-[#FFFFFF26]"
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
                        ? "rounded-md bg-[#ea384d1a] ring-1 ring-[#ea384d80] text-white"
                        : "rounded-md bg-[#191D29B3] border border-[#FFFFFF14] text-white/70 hover:border-[#FFFFFF26]"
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
                className="rounded-md bg-[#191D29B3] border border-[#FFFFFF14] text-white/70 hover:border-[#FFFFFF26]"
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
