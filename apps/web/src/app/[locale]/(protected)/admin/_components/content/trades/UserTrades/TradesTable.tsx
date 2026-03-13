"use client";

import type { TradeCancelReason } from "@bloxswaps/database";
import {
  addToast,
  Checkbox,
  Pagination,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@heroui/react";
import {
  CaretDownIcon,
  CaretRightIcon,
  CaretUpDownIcon,
  FunnelIcon,
  PackageIcon,
} from "@phosphor-icons/react";
import type { TradeResponseDto } from "@web/src/@types/api.responses";
import { PAGE_SIZE_OPTIONS } from "@web/src/lib/constants";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { BotTradeDetails } from "./BotTradeDetails";
import { ALL_STATUSES, formatDate, getTradeStatusColor } from "./utils";

type SortDir = "asc" | "desc";

interface TradesTableProps {
  trades: TradeResponseDto[];
}

export function TradesTable({ trades }: TradesTableProps) {
  const t = useTranslations("PAGES.TRADE.TRADE_RESULT");
  const tTable = useTranslations("PROFILE.TRADE_HISTORY_TABLE");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(
    new Set(ALL_STATUSES),
  );
  const [copiedTradeId, setCopiedTradeId] = useState<string | null>(null);

  const toggleSort = () => {
    setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
  };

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
    return trades.filter((t) => selectedStatuses.has(t.status));
  }, [trades, selectedStatuses]);

  const sortedTrades = useMemo(() => {
    return [...filteredTrades].sort((a, b) => {
      const aVal = new Date(a.updatedAt ?? a.createdAt ?? 0).getTime();
      const bVal = new Date(b.updatedAt ?? b.createdAt ?? 0).getTime();
      return sortDir === "asc" ? aVal - bVal : bVal - aVal;
    });
  }, [filteredTrades, sortDir]);

  const pageCount = Math.max(1, Math.ceil(sortedTrades.length / pageSize));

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

  const copyTradeId = async (tradeId: string) => {
    if (!navigator.clipboard) return;

    try {
      await navigator.clipboard.writeText(tradeId);
      addToast({
        title: tTable("COPY_SUCCESS_TITLE"),
        description: tTable("COPY_SUCCESS_DESC"),
        color: "success",
      });
      setCopiedTradeId(tradeId);
      window.setTimeout(() => {
        setCopiedTradeId((current) => (current === tradeId ? null : current));
      }, 1500);
    } catch (error) {
      console.error("Failed to copy trade ID:", error);
      addToast({
        title: tTable("COPY_FAILED_TITLE"),
        description: tTable("COPY_FAILED_DESC"),
        color: "danger",
      });
    }
  };

  return (
    <>
      <div className="rounded-xl ring-1 ring-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <Table
            removeWrapper
            aria-label="User trades table"
            classNames={{
              table: "min-w-[860px] md:min-w-full",
              tr: "rounded-none",
              th: "bg-white/5 text-white/80 rounded-none first:rounded-none last:rounded-none",
              thead: "rounded-none [&>tr]:first:rounded-none",
            }}
          >
            <TableHeader>
              <TableColumn className="w-10"> </TableColumn>
              <TableColumn>{tTable("COLUMNS.TRADE_ID")}</TableColumn>
              <TableColumn>
                <Popover placement="bottom-start">
                  <PopoverTrigger>
                    <button
                      className="flex items-center gap-1 hover:text-white transition-colors"
                      type="button"
                    >
                      {tTable("COLUMNS.STATUS")}
                      <FunnelIcon size={12} />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="bg-[#0B0F17] border border-[#1A1A1D] p-3">
                    <div className="flex flex-col gap-2">
                      <span className="text-xs text-gray-400 mb-1">
                        {tTable("FILTER_BY_STATUS")}
                      </span>
                      {ALL_STATUSES.map((status) => (
                        <Checkbox
                          key={status}
                          classNames={{
                            label: "text-xs text-white",
                          }}
                          isSelected={selectedStatuses.has(status)}
                          size="sm"
                          onValueChange={(checked) =>
                            toggleStatus(status, checked)
                          }
                        >
                          {tTable(`STATUSES.${status}`)}
                        </Checkbox>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </TableColumn>
              <TableColumn>{tTable("COLUMNS.REASON")}</TableColumn>
              <TableColumn>
                <button
                  className="flex items-center gap-1 hover:text-white transition-colors"
                  type="button"
                  onClick={toggleSort}
                >
                  {tTable("COLUMNS.UPDATED")}
                  <CaretUpDownIcon className="text-accent" size={14} />
                </button>
              </TableColumn>
              <TableColumn className="text-right">
                {tTable("COLUMNS.USER_ITEMS_VALUE")}
              </TableColumn>
              <TableColumn className="text-right">
                {tTable("COLUMNS.APP_ITEMS_VALUE")}
              </TableColumn>
              <TableColumn className="text-center">
                {tTable("COLUMNS.BOT_TRADES")}
              </TableColumn>
            </TableHeader>
            <TableBody>
              {pagedTrades.flatMap((trade) => {
                const isExpanded = expandedRows.has(trade.id);
                const statusColors = getTradeStatusColor(trade.status);

                const rows = [
                  <TableRow
                    key={trade.id}
                    className="hover:bg-white/5 cursor-pointer"
                    onClick={() => toggleExpand(trade.id)}
                  >
                    <TableCell>
                      {isExpanded ? (
                        <CaretDownIcon className="text-gray-400" size={16} />
                      ) : (
                        <CaretRightIcon className="text-gray-400" size={16} />
                      )}
                    </TableCell>
                    <TableCell>
                      <button
                        className="text-white font-mono text-xs hover:text-accent transition-colors cursor-copy"
                        title={copiedTradeId === trade.id ? "Copied" : trade.id}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void copyTradeId(trade.id);
                        }}
                      >
                        {trade.id.slice(0, 12)}...
                      </button>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors.bg} ${statusColors.border} border ${statusColors.text}`}
                      >
                        {tTable(`STATUSES.${trade.status}`)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-gray-400 text-xs">
                        {trade.cancelReason
                          ? t(
                              `CANCEL_REASONS.${trade.cancelReason as TradeCancelReason}.TITLE`,
                            )
                          : "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-gray-400 text-xs">
                        {formatDate(trade.updatedAt ?? trade.createdAt)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-white text-xs">
                        {trade.userItemsValue != null
                          ? Number(trade.userItemsValue).toLocaleString(
                              undefined,
                              {
                                maximumFractionDigits: 2,
                              },
                            )
                          : "—"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-white text-xs">
                        {trade.appItemsValue != null
                          ? Number(trade.appItemsValue).toLocaleString(
                              undefined,
                              {
                                maximumFractionDigits: 2,
                              },
                            )
                          : "—"}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <PackageIcon className="text-gray-500" size={14} />
                        <span className="text-white text-xs">
                          {trade.botTrades.length}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>,
                ];

                if (isExpanded) {
                  rows.push(
                    <TableRow
                      key={`${trade.id}-expanded`}
                      className="bg-[#060607]"
                    >
                      <TableCell className="p-0" colSpan={8}>
                        <BotTradeDetails botTrades={trade.botTrades} />
                      </TableCell>
                    </TableRow>,
                  );
                }

                return rows;
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 text-xs text-white/60">
        <div>
          {tTable("SHOWING_RANGE", {
            start: (page - 1) * pageSize + 1,
            end: Math.min(page * pageSize, sortedTrades.length),
            total: sortedTrades.length,
          })}
          {sortedTrades.length !== trades.length && (
            <span className="text-gray-500 ml-1">
              {tTable("SHOWING_TOTAL", { total: trades.length })}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 flex-col sm:flex-row">
          <Select
            disallowEmptySelection
            aria-label={tTable("ROWS_PER_PAGE_ARIA")}
            className="w-full sm:w-36"
            classNames={{
              trigger:
                "h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white",
              value: "text-white",
              popoverContent: "bg-[#0B0F17] border border-[#FFFFFF12]",
            }}
            popoverProps={{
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
              handlePageSizeChange(Number.isFinite(v) ? v : 10);
            }}
          >
            {PAGE_SIZE_OPTIONS.map((n) => (
              <SelectItem key={n}>
                {tTable("ROWS_LABEL", { count: n })}
              </SelectItem>
            ))}
          </Select>
          <Pagination
            showShadow
            classNames={{
              base: "text-white",
              wrapper: "gap-1",
              item: "rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[active=true]:border-0 data-[active=true]:ring-1 data-[active=true]:bg-transparent text-white/70 data-[hover=true]:border-[#FFFFFF26] data-[active=true]:text-white data-[active=true]:border-[#ea384d80]",
              cursor: "rounded-md bg-[#ea384d1a] ring-1 ring-[#ea384d80]",
              ellipsis: "text-white/60",
              chevronNext: "text-white",
              forwardIcon: "text-white/50",
            }}
            color="primary"
            page={page}
            total={pageCount}
            onChange={setPage}
          />
        </div>
      </div>
    </>
  );
}
