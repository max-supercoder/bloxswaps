"use client";

import type { TradeCancelReason } from "@bloxswaps/database";
import type { SortDescriptor } from "@heroui/react";
import {
  cn,
  ListBox,
  Pagination,
  ScrollShadow,
  Select,
  Table,
  toast,
} from "@heroui/react";
import { CaretRightIcon, PackageIcon } from "@phosphor-icons/react";
import type { TradeResponseDto } from "@web/src/@types/api.responses";
import { generatePageNumbers } from "@web/src/components/ui/pagination/pagination-utils";
import { TableFilterPopover } from "@web/src/components/ui/table/table-filter-popover";
import { TableSearchPopover } from "@web/src/components/ui/table/table-search-popover";
import { TableSortableColumnHeader } from "@web/src/components/ui/table/table-sortable-column-header";
import {
  tableExpandedRowClassName,
  tableFooterClassName,
  tableFooterControlsClassName,
  tableFooterLayoutClassName,
  tableMetaMutedClassName,
  tableMetaTextClassName,
  tableSelectItemClassName,
  tableSelectPopoverClassName,
  tableSelectTriggerClassName,
} from "@web/src/components/ui/table/table-styles";
import { PAGE_SIZE_OPTIONS } from "@web/src/lib/constants";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { BotTradeDetails } from "./BotTradeDetails";
import { ALL_STATUSES, formatDate, getTradeStatusColor } from "./utils";

interface TradesTableProps {
  trades: TradeResponseDto[];
}

export function TradesTable({ trades }: TradesTableProps) {
  const t = useTranslations("PAGES.TRADE.TRADE_RESULT");
  const tTable = useTranslations("PROFILE.TRADE_HISTORY_TABLE");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
    column: "updatedAt",
    direction: "descending",
  });
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(
    new Set(ALL_STATUSES),
  );
  const [tradeIdSearch, setTradeIdSearch] = useState("");
  const [copiedTradeId, setCopiedTradeId] = useState<string | null>(null);

  const toggleStatus = (status: string, checked: boolean) => {
    setSelectedStatuses((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(status);
      } else {
        next.delete(status);
      }
      return next;
    });
  };

  const filteredTrades = useMemo(() => {
    const search = tradeIdSearch.trim().toLowerCase();
    return trades.filter((tx) => {
      if (!selectedStatuses.has(tx.status)) return false;
      if (search && !tx.id.toLowerCase().includes(search)) return false;
      return true;
    });
  }, [trades, selectedStatuses, tradeIdSearch]);

  const sortedTrades = useMemo(() => {
    return [...filteredTrades].sort((a, b) => {
      const aVal = new Date(a.updatedAt ?? a.createdAt ?? 0).getTime();
      const bVal = new Date(b.updatedAt ?? b.createdAt ?? 0).getTime();
      return sortDescriptor.direction === "ascending"
        ? aVal - bVal
        : bVal - aVal;
    });
  }, [filteredTrades, sortDescriptor]);

  const pageCount = Math.max(1, Math.ceil(sortedTrades.length / pageSize));

  const pageNumbers = useMemo(
    () => generatePageNumbers(page, pageCount),
    [page, pageCount],
  );

  const pagedTrades = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedTrades.slice(start, start + pageSize);
  }, [sortedTrades, page, pageSize]);

  const toggleExpand = (tradeId: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(tradeId)) {
        next.delete(tradeId);
      } else {
        next.add(tradeId);
      }
      return next;
    });
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const handleSortChange = (descriptor: SortDescriptor) => {
    if (descriptor.column === "updatedAt") {
      setSortDescriptor(descriptor);
    }
  };

  const copyTradeId = async (tradeId: string) => {
    if (!navigator.clipboard) return;

    try {
      await navigator.clipboard.writeText(tradeId);
      toast.success(tTable("COPY_SUCCESS_TITLE"), {
        description: tTable("COPY_SUCCESS_DESC"),
      });
      setCopiedTradeId(tradeId);
      window.setTimeout(() => {
        setCopiedTradeId((current) => (current === tradeId ? null : current));
      }, 1500);
    } catch (error) {
      console.error("Failed to copy trade ID:", error);
      toast.danger(tTable("COPY_FAILED_TITLE"), {
        description: tTable("COPY_FAILED_DESC"),
      });
    }
  };

  const statusOptions = useMemo(
    () =>
      ALL_STATUSES.map((status) => ({
        key: status,
        label: tTable(`STATUSES.${status}`),
      })),
    [tTable],
  );

  return (
    <Table variant="primary">
      <ScrollShadow
        className="min-h-[480px] w-full"
        orientation="horizontal"
        size={30}
      >
        <Table.Content
          aria-label={tTable("TABLE_ARIA")}
          className="min-w-[960px]"
          sortDescriptor={sortDescriptor}
          onSortChange={handleSortChange}
        >
          <Table.Header>
            <Table.Column className="w-10" />
            <Table.Column isRowHeader>
              <TableSearchPopover
                label={tTable("COLUMNS.TRADE_ID")}
                placeholder={tTable("SEARCH_TRADE_ID_PLACEHOLDER")}
                title={tTable("SEARCH_TRADE_ID_TITLE")}
                value={tradeIdSearch}
                onChange={(value) => {
                  setTradeIdSearch(value);
                  setPage(1);
                }}
              />
            </Table.Column>
            <Table.Column>
              <TableFilterPopover
                label={tTable("COLUMNS.STATUS")}
                options={statusOptions}
                selectedKeys={selectedStatuses}
                title={tTable("FILTER_BY_STATUS")}
                onToggle={toggleStatus}
              />
            </Table.Column>
            <Table.Column>{tTable("COLUMNS.REASON")}</Table.Column>
            <Table.Column allowsSorting id="updatedAt">
              {({ sortDirection }) => (
                <TableSortableColumnHeader sortDirection={sortDirection}>
                  {tTable("COLUMNS.UPDATED")}
                </TableSortableColumnHeader>
              )}
            </Table.Column>
            <Table.Column className="text-right">
              {tTable("COLUMNS.USER_ITEMS_VALUE")}
            </Table.Column>
            <Table.Column className="text-right">
              {tTable("COLUMNS.APP_ITEMS_VALUE")}
            </Table.Column>
            <Table.Column className="text-center">
              {tTable("COLUMNS.BOT_TRADES")}
            </Table.Column>
          </Table.Header>
          <Table.Body
            renderEmptyState={() => (
              <div className="flex min-h-[320px] items-center justify-center px-6 text-sm text-foreground/60">
                {tTable("NO_MATCHES")}
              </div>
            )}
          >
            {pagedTrades.flatMap((trade) => {
              const isExpanded = expandedRows.has(trade.id);
              const statusColors = getTradeStatusColor(trade.status);

              const rows = [
                <Table.Row
                  key={trade.id}
                  aria-expanded={isExpanded}
                  className={cn(
                    "group/row cursor-pointer select-none transition-colors hover:bg-white/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/30",
                  )}
                  id={trade.id}
                  onAction={() => toggleExpand(trade.id)}
                >
                  <Table.Cell>
                    <div className="flex items-center gap-1.5">
                      <span className="w-0.5 h-5 rounded-full shrink-0 bg-blue-500" />
                      <CaretRightIcon
                        className={cn(
                          "text-white/40 transition-all group-hover/row:text-white/80",
                          isExpanded && "rotate-90 text-white/80",
                        )}
                        size={16}
                      />
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <button
                      className="cursor-copy font-mono text-xs text-accent/80 transition-colors hover:text-accent"
                      title={
                        copiedTradeId === trade.id
                          ? tTable("COPY_SUCCESS_TITLE")
                          : trade.id
                      }
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void copyTradeId(trade.id);
                      }}
                    >
                      {trade.id.slice(0, 12)}...
                    </button>
                  </Table.Cell>
                  <Table.Cell>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                        statusColors.bg,
                        statusColors.border,
                        statusColors.text,
                      )}
                    >
                      {tTable(`STATUSES.${trade.status}`)}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span className="text-xs text-white/60">
                      {trade.cancelReason
                        ? t(
                            `CANCEL_REASONS.${trade.cancelReason satisfies TradeCancelReason}.TITLE`,
                          )
                        : tTable("EMPTY_VALUE")}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span className="text-xs text-white/60 tabular-nums">
                      {formatDate(trade.updatedAt ?? trade.createdAt)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="text-right">
                    <span className="text-xs text-white/80 font-mono tabular-nums">
                      {trade.userItemsValue != null
                        ? Number(trade.userItemsValue).toLocaleString(
                            undefined,
                            {
                              maximumFractionDigits: 2,
                            },
                          )
                        : tTable("EMPTY_VALUE")}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="text-right">
                    <span className="text-xs text-white/80 font-mono tabular-nums">
                      {trade.appItemsValue != null
                        ? Number(trade.appItemsValue).toLocaleString(
                            undefined,
                            {
                              maximumFractionDigits: 2,
                            },
                          )
                        : tTable("EMPTY_VALUE")}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="text-center">
                    <div className="flex items-center justify-center gap-1 text-white/70">
                      <PackageIcon className="text-white/30" size={14} />
                      <span className="text-xs tabular-nums">
                        {trade.botTrades.length}
                      </span>
                    </div>
                  </Table.Cell>
                </Table.Row>,
              ];

              if (isExpanded) {
                rows.push(
                  <Table.Row
                    key={`${trade.id}-expanded`}
                    className={tableExpandedRowClassName}
                  >
                    <Table.Cell className="p-0" colSpan={8}>
                      <BotTradeDetails botTrades={trade.botTrades} />
                    </Table.Cell>
                  </Table.Row>,
                );
              }

              return rows;
            })}
          </Table.Body>
        </Table.Content>
      </ScrollShadow>
      <Table.Footer className={tableFooterClassName}>
        <div className={tableFooterLayoutClassName}>
          <div className={tableMetaTextClassName}>
            {tTable("SHOWING_RANGE", {
              start: (page - 1) * pageSize + 1,
              end: Math.min(page * pageSize, sortedTrades.length),
              total: sortedTrades.length,
            })}
            {sortedTrades.length !== trades.length && (
              <span className={tableMetaMutedClassName}>
                {tTable("SHOWING_TOTAL", {
                  total: trades.length,
                })}
              </span>
            )}
          </div>
          <div className={tableFooterControlsClassName}>
            <Select
              aria-label={tTable("ROWS_PER_PAGE_ARIA")}
              className="w-full sm:w-36"
              value={String(pageSize)}
              onChange={(value) => {
                const selectedValue = Array.isArray(value) ? value[0] : value;
                const parsed = parseInt(String(selectedValue ?? pageSize), 10);
                handlePageSizeChange(Number.isFinite(parsed) ? parsed : 10);
              }}
            >
              <Select.Trigger className={tableSelectTriggerClassName}>
                <Select.Value className="text-white/82" />
                <Select.Indicator className="text-white/62" />
              </Select.Trigger>
              <Select.Popover className={tableSelectPopoverClassName}>
                <ListBox className="p-1">
                  {PAGE_SIZE_OPTIONS.map((n) => (
                    <ListBox.Item
                      key={n}
                      className={tableSelectItemClassName}
                      id={String(n)}
                      textValue={tTable("ROWS_LABEL", { count: n })}
                    >
                      {tTable("ROWS_LABEL", {
                        count: n,
                      })}
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            <Pagination size="sm">
              <Pagination.Content>
                <Pagination.Item>
                  <Pagination.Previous
                    isDisabled={page === 1}
                    onPress={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <Pagination.PreviousIcon />
                    <span>{tTable("PREVIOUS")}</span>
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
                        isActive={entry.value === page}
                        onPress={() => setPage(entry.value)}
                      >
                        {entry.value}
                      </Pagination.Link>
                    </Pagination.Item>
                  ),
                )}
                <Pagination.Item>
                  <Pagination.Next
                    isDisabled={page === pageCount}
                    onPress={() => setPage((p) => Math.min(pageCount, p + 1))}
                  >
                    <span>{tTable("NEXT")}</span>
                    <Pagination.NextIcon />
                  </Pagination.Next>
                </Pagination.Item>
              </Pagination.Content>
            </Pagination>
          </div>
        </div>
      </Table.Footer>
    </Table>
  );
}
