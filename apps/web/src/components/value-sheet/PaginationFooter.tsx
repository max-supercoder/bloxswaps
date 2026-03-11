"use client";

import { Pagination, Select, SelectItem } from "@heroui/react";
import { useTranslations } from "next-intl";

type Props = {
  page: number;
  pageCount: number;
  pageSize: number;
  pagedCount: number;
  filteredCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
};

const pageSizeOptions = [
  { key: "25", label: "25 rows" },
  { key: "50", label: "50 rows" },
];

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

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-white/60">
      <div>
        {t("PAGINATION.SHOWING_RANGE", {
          start: ((page - 1) * pageSize + (pagedCount > 0 ? 1 : 0)).toString(),
          end: ((page - 1) * pageSize + pagedCount).toString(),
          total: filteredCount.toString(),
        })}
      </div>
      <div className="flex items-center gap-3 flex-col sm:flex-row">
        <Select
          disallowEmptySelection
          aria-label={t("PAGINATION.ROWS_PER_PAGE")}
          className="w-full sm:w-36"
          classNames={{
            trigger:
              "h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white",
            value: "text-white",
            popoverContent: "bg-[#0B0F17] border border-[#FFFFFF12]",
          }}
          popoverProps={{
            // Ensure popover stays open and interactive
            shouldCloseOnScroll: false,
            portalContainer:
              typeof window !== "undefined" ? document.body : undefined,
          }}
          selectedKeys={new Set([String(pageSize)])}
          selectionMode="single"
          variant="bordered"
          onSelectionChange={(keys) => {
            const first = Array.from(keys as Set<string | number>)[0];
            const selected = String(first ?? pageSize);
            const v = parseInt(selected, 10);
            onPageSizeChange(Number.isFinite(v) ? v : 50);
          }}
        >
          {pageSizeOptions.map((n) => (
            <SelectItem key={n.key}>
              {t("PAGINATION.ROWS_LABEL", { count: n.key })}
            </SelectItem>
          ))}
        </Select>
        <Pagination
          showShadow
          classNames={{
            base: "text-white",
            wrapper: "gap-1",
            item: "rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[active=true]:border-0 data-[active=true]:ring-1 data-[active=true]:bg-transparent text-white/70 data-[hover=true]:border-[#FFFFFF26] data-[active=true]:text-white data-[active=true]:border-[#ea384d80]",
            // prev: 'h-8 w-8 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] text-white/70 data-[hover=true]:border-[#FFFFFF26] data-[disabled=true]:opacity-40',
            // next: 'h-8 w-8 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] text-white/70 data-[hover=true]:border-[#FFFFFF26] data-[disabled=true]:opacity-40',
            cursor: "rounded-md bg-[#ea384d1a] ring-1 ring-[#ea384d80]",
            ellipsis: "text-white/60",
            chevronNext: "text-white",
            forwardIcon: "text-white/50",
          }}
          color="primary"
          page={page}
          total={pageCount}
          onChange={onPageChange}
        />
      </div>
    </div>
  );
}
