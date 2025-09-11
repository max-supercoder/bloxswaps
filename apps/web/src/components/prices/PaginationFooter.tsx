'use client';

import { Pagination, Select, SelectItem } from '@heroui/react';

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
  { key: '25', label: '25 rows' },
  { key: '50', label: '50 rows' },
  { key: '100', label: '100 rows' },
];

export default function PaginationFooter(props: Props) {
  const { page, pageCount, pageSize, pagedCount, filteredCount, onPageChange, onPageSizeChange } =
    props;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-white/60">
      <div>
        Showing {(page - 1) * pageSize + (pagedCount > 0 ? 1 : 0)}–
        {(page - 1) * pageSize + pagedCount} of {filteredCount} items
      </div>
      <div className="flex items-center gap-3">
        <Select
          disallowEmptySelection
          aria-label="Rows per page"
          className="w-full sm:w-36"
          classNames={{
            trigger:
              'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white',
            value: 'text-white',
            popoverContent: 'bg-[#0B0F17] border border-[#FFFFFF12]',
          }}
          popoverProps={{
            // Ensure popover stays open and interactive
            shouldCloseOnScroll: false,
            portalContainer: typeof window !== 'undefined' ? document.body : undefined,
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
            <SelectItem key={n.key}>{n.label}</SelectItem>
          ))}
        </Select>
        <Pagination
          showShadow
          color="primary"
          page={page}
          total={pageCount}
          onChange={onPageChange}
        />
      </div>
    </div>
  );
}
