"use client";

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
    return transactions.filter((tx) => {
      if (!selectedReasons.has(tx.reason)) return false;
      if (
        tx.tradeId &&
        !primaryTxIds.has(tx.id) &&
        !expandedTradeRelatives.has(tx.tradeId)
      ) {
        return false;
      }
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
      toast.success("Copied!", {
        description: "Trade ID copied to clipboard.",
      });
      setCopiedTradeId(tradeId);
      window.setTimeout(() => {
        setCopiedTradeId((current) => (current === tradeId ? null : current));
      }, 1500);
    } catch (error) {
      console.error("Failed to copy trade ID:", error);
      toast.danger("Copy failed", {
        description: "Unable to copy trade ID.",
      });
    }
  };

  return (
    <>
      <div className="rounded-xl ring-1 ring-white/10 overflow-hidden">
        <Table>
          <Table.ScrollContainer>
            <Table.Content aria-label="User transactions table">
              <Table.Header className="[&>tr]:first:rounded-none">
                <Table.Column className="w-10 bg-white/5 text-white/80 rounded-none" />
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  <button
                    className="flex items-center gap-1 hover:text-white transition-colors"
                    type="button"
                    onClick={toggleSort}
                  >
                    Date
                    <CaretUpDownIcon className="text-accent" size={14} />
                  </button>
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  Amount
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  <Popover>
                    <PopoverTrigger>
                      <button
                        className="flex items-center gap-1 hover:text-white transition-colors"
                        type="button"
                      >
                        Reason
                        <FunnelIcon size={12} />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="bg-[#0B0F17] border border-[#1A1A1D] p-3"
                      placement="bottom start"
                    >
                      <div className="flex flex-col gap-2">
                        <span className="text-xs text-gray-400 mb-1">
                          Filter by reason
                        </span>
                        {ALL_REASONS.map((reason) => (
                          <Checkbox
                            key={reason}
                            className="[&_.checkbox__label]:text-xs [&_.checkbox__label]:text-white"
                            isSelected={selectedReasons.has(reason)}
                            onChange={(checked) =>
                              toggleReason(reason, checked)
                            }
                          >
                            {reason}
                          </Checkbox>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  Starting
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  Ending
                </Table.Column>
                <Table.Column className="bg-white/5 text-white/80 rounded-none">
                  Related
                </Table.Column>
              </Table.Header>
              <Table.Body>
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
                    <Table.Row
                      key={tx.id}
                      className={`hover:bg-white/5 rounded-none ${expandable ? "cursor-pointer" : ""}`}
                      onClick={() => expandable && toggleExpand(tx.id, tradeId)}
                    >
                      <Table.Cell>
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
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-gray-400 text-xs">
                          {formatDate(tx.createdAt)}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center gap-1">
                          <CoinIcon className="w-4 h-4" />
                          <span
                            className={`font-mono text-sm font-medium ${amountColor}`}
                          >
                            {formatAmount(tx.amount)}
                          </span>
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${reasonColors.bg} ${reasonColors.border} border ${reasonColors.text}`}
                        >
                          {tx.reason}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center gap-1">
                          <CoinIcon className="w-3 h-3 opacity-60" />
                          <span className="text-gray-400 text-xs font-mono">
                            {parseFloat(String(tx.startingSiteBalance)).toFixed(
                              2,
                            )}
                          </span>
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center gap-1">
                          <CoinIcon className="w-3 h-3 opacity-60" />
                          <span className="text-gray-400 text-xs font-mono">
                            {parseFloat(String(tx.endingSiteBalance)).toFixed(
                              2,
                            )}
                          </span>
                        </div>
                      </Table.Cell>
                      <Table.Cell>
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
                            <span className="text-xs">-&gt;</span>
                            <span className="text-xs font-mono">
                              Bot #{tx.botTradeId}
                            </span>
                          </div>
                        ) : (
                          <span className="text-gray-500 text-xs">-</span>
                        )}
                      </Table.Cell>
                    </Table.Row>,
                  ];

                  if (isExpanded && tx.tradeId) {
                    rows.push(
                      <Table.Row
                        key={`${tx.id}-expanded`}
                        className="bg-[#060607] rounded-none"
                      >
                        <Table.Cell className="p-0" colSpan={7}>
                          <TransactionTradeDetails
                            botTradeId={tx.botTradeId}
                            tradeId={tx.tradeId}
                          />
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
            aria-label={t("PAGINATION.ROWS_PER_PAGE")}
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
                    textValue={t("PAGINATION.ROWS_LABEL", { count: n })}
                  >
                    {t("PAGINATION.ROWS_LABEL", { count: n })}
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
              Previous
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
