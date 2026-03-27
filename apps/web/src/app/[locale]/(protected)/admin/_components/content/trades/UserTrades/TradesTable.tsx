"use client";

import type { TradeCancelReason } from "@bloxswaps/database";
import {
  Checkbox,
  ListBox,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  Table,
  toast,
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
    return trades.filter((tx) => selectedStatuses.has(tx.status));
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

  return (
    <>
      <div className="rounded-xl ring-1 ring-white/10 overflow-hidden">
        <Table>
          <Table.ScrollContainer>
            <Table.Content aria-label="User trades table">
              <Table.Header className="[&>tr]:first:rounded-none">
                <Table.Column className="w-10 bg-white/5 text-white/80 rounded-none" />
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  {tTable("COLUMNS.TRADE_ID")}
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  <Popover>
                    <PopoverTrigger>
                      <button
                        className="flex items-center gap-1 hover:text-white transition-colors"
                        type="button"
                      >
                        {tTable("COLUMNS.STATUS")}
                        <FunnelIcon size={12} />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="bg-[#0B0F17] border border-[#1A1A1D] p-3"
                      placement="bottom start"
                    >
                      <div className="flex flex-col gap-2">
                        <span className="text-xs text-gray-400 mb-1">
                          {tTable("FILTER_BY_STATUS")}
                        </span>
                        {ALL_STATUSES.map((status) => (
                          <Checkbox
                            key={status}
                            className="[&_.checkbox__label]:text-xs [&_.checkbox__label]:text-white"
                            isSelected={selectedStatuses.has(status)}
                            onChange={(checked) =>
                              toggleStatus(status, checked)
                            }
                          >
                            {tTable(`STATUSES.${status}`)}
                          </Checkbox>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  {tTable("COLUMNS.REASON")}
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  <button
                    className="flex items-center gap-1 hover:text-white transition-colors"
                    type="button"
                    onClick={toggleSort}
                  >
                    {tTable("COLUMNS.UPDATED")}
                    <CaretUpDownIcon className="text-accent" size={14} />
                  </button>
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none text-right">
                  {tTable("COLUMNS.USER_ITEMS_VALUE")}
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none text-right">
                  {tTable("COLUMNS.APP_ITEMS_VALUE")}
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none text-center">
                  {tTable("COLUMNS.BOT_TRADES")}
                </Table.Column>
              </Table.Header>
              <Table.Body>
                {pagedTrades.flatMap((trade) => {
                  const isExpanded = expandedRows.has(trade.id);
                  const statusColors = getTradeStatusColor(trade.status);

                  const rows = [
                    <Table.Row
                      key={trade.id}
                      className="hover:bg-white/5 cursor-pointer rounded-none"
                      onClick={() => toggleExpand(trade.id)}
                    >
                      <Table.Cell>
                        {isExpanded ? (
                          <CaretDownIcon className="text-gray-400" size={16} />
                        ) : (
                          <CaretRightIcon className="text-gray-400" size={16} />
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <button
                          className="text-white font-mono text-xs hover:text-accent transition-colors cursor-copy"
                          title={
                            copiedTradeId === trade.id ? "Copied" : trade.id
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
                          className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors.bg} ${statusColors.border} border ${statusColors.text}`}
                        >
                          {tTable(`STATUSES.${trade.status}`)}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-gray-400 text-xs">
                          {trade.cancelReason
                            ? t(
                                `CANCEL_REASONS.${trade.cancelReason as TradeCancelReason}.TITLE`,
                              )
                            : "-"}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-gray-400 text-xs">
                          {formatDate(trade.updatedAt ?? trade.createdAt)}
                        </span>
                      </Table.Cell>
                      <Table.Cell className="text-right">
                        <span className="text-white text-xs">
                          {trade.userItemsValue != null
                            ? Number(trade.userItemsValue).toLocaleString(
                                undefined,
                                {
                                  maximumFractionDigits: 2,
                                },
                              )
                            : "-"}
                        </span>
                      </Table.Cell>
                      <Table.Cell className="text-right">
                        <span className="text-white text-xs">
                          {trade.appItemsValue != null
                            ? Number(trade.appItemsValue).toLocaleString(
                                undefined,
                                {
                                  maximumFractionDigits: 2,
                                },
                              )
                            : "-"}
                        </span>
                      </Table.Cell>
                      <Table.Cell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          <PackageIcon className="text-gray-500" size={14} />
                          <span className="text-white text-xs">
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
                        className="bg-[#060607] rounded-none"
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
          </Table.ScrollContainer>
        </Table>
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
            aria-label={tTable("ROWS_PER_PAGE_ARIA")}
            className="w-full sm:w-36"
            value={String(pageSize)}
            onChange={(value) => {
              const selectedValue = Array.isArray(value) ? value[0] : value;
              const parsed = parseInt(String(selectedValue ?? pageSize), 10);
              handlePageSizeChange(Number.isFinite(parsed) ? parsed : 10);
            }}
          >
            <Select.Trigger className="h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white">
              <Select.Value className="text-white" />
              <Select.Indicator className="text-white" />
            </Select.Trigger>
            <Select.Popover className="bg-[#0B0F17] border border-[#FFFFFF12]">
              <ListBox>
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <ListBox.Item
                    key={n}
                    id={String(n)}
                    textValue={tTable("ROWS_LABEL", { count: n })}
                  >
                    {tTable("ROWS_LABEL", { count: n })}
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          <div className="flex items-center gap-2">
            <button
              className="rounded-md border border-[#FFFFFF14] bg-[#191D29B3] px-3 py-2 text-white/70 transition-colors hover:border-[#FFFFFF26] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              disabled={page === 1}
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Back
            </button>
            <span className="min-w-16 text-center text-white/70">
              {page} / {pageCount}
            </span>
            <button
              className="rounded-md border border-[#FFFFFF14] bg-[#191D29B3] px-3 py-2 text-white/70 transition-colors hover:border-[#FFFFFF26] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              disabled={page === pageCount}
              type="button"
              onClick={() =>
                setPage((current) => Math.min(pageCount, current + 1))
              }
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
