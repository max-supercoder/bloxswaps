"use client";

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
} from "@phosphor-icons/react";
import type { TransactionResponseDto } from "@web/src/@types/api.responses";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { PAGE_SIZE_OPTIONS } from "@web/src/lib/constants";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { TransactionTradeDetails } from "./TransactionTradeDetails";
import {
  ALL_REASONS,
  formatAmount,
  formatDate,
  getAmountColor,
  getReasonColor,
} from "./utils";

type SortDir = "asc" | "desc";

interface TransactionsTableProps {
  transactions: TransactionResponseDto[];
}

export function TransactionsTable({ transactions }: TransactionsTableProps) {
  const t = useTranslations("COMMON");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [selectedReasons, setSelectedReasons] = useState<Set<string>>(
    new Set(ALL_REASONS),
  );
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [copiedTradeId, setCopiedTradeId] = useState<string | null>(null);
  const [expandedTradeRelatives, setExpandedTradeRelatives] = useState<
    Set<string>
  >(new Set());

  const toggleExpand = (txId: number, tradeId: string | null) => {
    if (!tradeId) return;
    const key = String(txId);
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const toggleSort = () => {
    setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
  };

  const toggleReason = (reason: string, checked: boolean) => {
    setSelectedReasons((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(reason);
      } else {
        next.delete(reason);
      }
      return next;
    });
  };

  const { primaryTxIds, relativeCountByTrade } = useMemo(() => {
    const seen = new Set<string>();
    const primaries = new Set<number>();
    const counts = new Map<string, number>();
    for (const tx of transactions) {
      if (!selectedReasons.has(tx.reason)) continue;
      if (!tx.tradeId) {
        primaries.add(tx.id);
        continue;
      }
      if (!seen.has(tx.tradeId)) {
        seen.add(tx.tradeId);
        primaries.add(tx.id);
      } else {
        counts.set(tx.tradeId, (counts.get(tx.tradeId) ?? 0) + 1);
      }
    }
    return { primaryTxIds: primaries, relativeCountByTrade: counts };
  }, [transactions, selectedReasons]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (!selectedReasons.has(t.reason)) return false;
      if (
        t.tradeId &&
        !primaryTxIds.has(t.id) &&
        !expandedTradeRelatives.has(t.tradeId)
      )
        return false;
      return true;
    });
  }, [transactions, selectedReasons, primaryTxIds, expandedTradeRelatives]);

  const toggleTradeRelatives = (tradeId: string) => {
    setExpandedTradeRelatives((prev) => {
      const next = new Set(prev);
      if (next.has(tradeId)) next.delete(tradeId);
      else next.add(tradeId);
      return next;
    });
  };

  const sortedTransactions = useMemo(() => {
    return [...filteredTransactions].sort((a, b) => {
      const aVal = new Date(a.createdAt ?? 0).getTime();
      const bVal = new Date(b.createdAt ?? 0).getTime();
      return sortDir === "asc" ? aVal - bVal : bVal - aVal;
    });
  }, [filteredTransactions, sortDir]);

  const pageCount = Math.max(
    1,
    Math.ceil(sortedTransactions.length / pageSize),
  );

  const pagedTransactions = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedTransactions.slice(start, start + pageSize);
  }, [sortedTransactions, page, pageSize]);

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const copyTradeId = async (tradeId: string) => {
    if (!navigator.clipboard) return;

    try {
      await navigator.clipboard.writeText(tradeId);
      addToast({
        title: "Copied!",
        description: "Trade ID copied to clipboard.",
        color: "success",
      });
      setCopiedTradeId(tradeId);
      window.setTimeout(() => {
        setCopiedTradeId((current) => (current === tradeId ? null : current));
      }, 1500);
    } catch (error) {
      console.error("Failed to copy trade ID:", error);
      addToast({
        title: "Copy failed",
        description: "Unable to copy trade ID.",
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
            aria-label="User transactions table"
            classNames={{
              table: "min-w-[860px] md:min-w-full",
              tr: "rounded-none",
              th: "bg-white/5 text-white/80 rounded-none first:rounded-none last:rounded-none",
              thead: "rounded-none [&>tr]:first:rounded-none",
            }}
          >
            <TableHeader>
              <TableColumn className="w-10"> </TableColumn>
              <TableColumn>
                <button
                  className="flex items-center gap-1 hover:text-white transition-colors"
                  type="button"
                  onClick={toggleSort}
                >
                  Date
                  <CaretUpDownIcon className="text-accent" size={14} />
                </button>
              </TableColumn>
              <TableColumn>Amount</TableColumn>
              <TableColumn>
                <Popover placement="bottom-start">
                  <PopoverTrigger>
                    <button
                      className="flex items-center gap-1 hover:text-white transition-colors"
                      type="button"
                    >
                      Reason
                      <FunnelIcon size={12} />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="bg-[#0B0F17] border border-[#1A1A1D] p-3">
                    <div className="flex flex-col gap-2">
                      <span className="text-xs text-gray-400 mb-1">
                        Filter by reason
                      </span>
                      {ALL_REASONS.map((reason) => (
                        <Checkbox
                          key={reason}
                          classNames={{
                            label: "text-xs text-white",
                          }}
                          isSelected={selectedReasons.has(reason)}
                          size="sm"
                          onValueChange={(checked) =>
                            toggleReason(reason, checked)
                          }
                        >
                          {reason}
                        </Checkbox>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </TableColumn>
              <TableColumn>Starting</TableColumn>
              <TableColumn>Ending</TableColumn>
              <TableColumn>Related</TableColumn>
            </TableHeader>
            <TableBody>
              {pagedTransactions.flatMap((tx) => {
                const reasonColors = getReasonColor(tx.reason);
                const amountColor = getAmountColor(tx.amount);
                const tradeId = tx.tradeId;
                const isMainTrade = !!tradeId && primaryTxIds.has(tx.id);
                const isRelativeTrade = !!tradeId && !primaryTxIds.has(tx.id);
                const expandable = !!tradeId;
                const isExpanded = expandedRows.has(String(tx.id));
                const relativeCount = tradeId
                  ? (relativeCountByTrade.get(tradeId) ?? 0)
                  : 0;

                const rows = [
                  <TableRow
                    key={tx.id}
                    className={`hover:bg-white/5 ${expandable ? "cursor-pointer" : ""}`}
                    onClick={() => expandable && toggleExpand(tx.id, tradeId)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-0.5 h-5 rounded-full shrink-0 ${isMainTrade ? "bg-blue-500" : isRelativeTrade ? "bg-white/8" : "bg-transparent"}`}
                        />
                        {expandable ? (
                          isExpanded ? (
                            <CaretDownIcon
                              className="text-gray-400"
                              size={16}
                            />
                          ) : (
                            <CaretRightIcon
                              className="text-gray-400"
                              size={16}
                            />
                          )
                        ) : (
                          <span className="w-4" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-gray-400 text-xs">
                        {formatDate(tx.createdAt)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <CoinIcon className="w-4 h-4" />
                        <span
                          className={`font-mono text-sm font-medium ${amountColor}`}
                        >
                          {formatAmount(tx.amount)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${reasonColors.bg} ${reasonColors.border} border ${reasonColors.text}`}
                      >
                        {tx.reason}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <CoinIcon className="w-3 h-3 opacity-60" />
                        <span className="text-gray-400 text-xs font-mono">
                          {parseFloat(String(tx.startingSiteBalance)).toFixed(
                            2,
                          )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <CoinIcon className="w-3 h-3 opacity-60" />
                        <span className="text-gray-400 text-xs font-mono">
                          {parseFloat(String(tx.endingSiteBalance)).toFixed(2)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {isMainTrade && tradeId ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            className="text-blue-400/70 text-xs font-mono hover:text-blue-300 transition-colors cursor-copy"
                            title={
                              copiedTradeId === tradeId ? "Copied" : tradeId
                            }
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void copyTradeId(tradeId);
                            }}
                          >
                            {tradeId.slice(0, 8)}...
                          </button>
                          {relativeCount > 0 && (
                            <button
                              className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 border border-white/10 transition-colors"
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleTradeRelatives(tradeId);
                              }}
                            >
                              {expandedTradeRelatives.has(tradeId)
                                ? "Hide related"
                                : `${relativeCount} related`}
                            </button>
                          )}
                        </div>
                      ) : isRelativeTrade ? (
                        <div className="flex items-center gap-1 text-gray-500">
                          <span className="text-xs">↳</span>
                          <span className="text-xs font-mono">
                            Bot #{tx.botTradeId}
                          </span>
                        </div>
                      ) : (
                        <span className="text-gray-500 text-xs">-</span>
                      )}
                    </TableCell>
                  </TableRow>,
                ];

                if (isExpanded && tx.tradeId) {
                  rows.push(
                    <TableRow
                      key={`${tx.id}-expanded`}
                      className="bg-[#060607]"
                    >
                      <TableCell className="p-0" colSpan={7}>
                        <TransactionTradeDetails
                          botTradeId={tx.botTradeId}
                          tradeId={tx.tradeId}
                        />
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
          Showing {(page - 1) * pageSize + 1} -{" "}
          {Math.min(page * pageSize, sortedTransactions.length)} of{" "}
          {sortedTransactions.length}
          {sortedTransactions.length !== transactions.length && (
            <span className="text-gray-500 ml-1">
              ({transactions.length} total)
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 flex-col sm:flex-row">
          <Select
            disallowEmptySelection
            aria-label="Rows per page"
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
                {t("PAGINATION.ROWS_LABEL", { count: n })}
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
