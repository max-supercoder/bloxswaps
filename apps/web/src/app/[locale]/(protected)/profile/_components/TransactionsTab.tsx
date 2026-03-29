"use client";

import { SiteBalanceTransactionReason } from "@bloxswaps/database";
import type { SortDescriptor } from "@heroui/react";
import {
  ListBox,
  Pagination,
  Select,
  Spinner,
  Table,
  toast,
} from "@heroui/react";
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { generatePageNumbers } from "@web/src/components/ui/pagination/pagination-utils";
import { TableFilterPopover } from "@web/src/components/ui/table/table-filter-popover";
import { TableSortableColumnHeader } from "@web/src/components/ui/table/table-sortable-column-header";
import {
  tableExpandedRowClassName,
  tableFooterClassName,
  tableFooterControlsClassName,
  tableFooterLayoutClassName,
  tableHeaderColumnClassName,
  tableMetaMutedClassName,
  tableMetaTextClassName,
  tableSelectItemClassName,
  tableSelectPopoverClassName,
  tableSelectTriggerClassName,
  tableSurfaceClassName,
} from "@web/src/components/ui/table/table-styles";
import {
  buildTransactionGrouping,
  getTransactionGroupKey,
} from "@web/src/components/ui/table/transaction-grouping";
import { useUserTransactionsQuery } from "@web/src/hooks/user/useTransactionsQuery";
import { PAGE_SIZE_OPTIONS } from "@web/src/lib/constants";
import { motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import TransactionTradeDetails from "./TransactionTradeDetails";

const ALL_REASONS = Object.values(SiteBalanceTransactionReason);

const formatDate = (date: Date | string, locale: string) =>
  new Date(date).toLocaleString(locale);

const formatAmount = (amount: string | number | { toString(): string }) => {
  const num = parseFloat(String(amount));
  return num >= 0 ? `+${num.toFixed(2)}` : num.toFixed(2);
};

const getAmountColor = (amount: string | number | { toString(): string }) => {
  const num = parseFloat(String(amount));
  return num >= 0 ? "text-green-400" : "text-red-400";
};

const getReasonColor = (reason: string) => {
  switch (reason) {
    case "TRADE":
      return {
        bg: "bg-blue-900/30",
        border: "border-blue-500/30",
        text: "text-blue-400",
      };
    case "AFFILIATE":
      return {
        bg: "bg-purple-900/30",
        border: "border-purple-500/30",
        text: "text-purple-400",
      };
    case "ADMIN":
      return {
        bg: "bg-yellow-900/30",
        border: "border-yellow-500/30",
        text: "text-yellow-400",
      };
    case "BONUS":
      return {
        bg: "bg-green-900/30",
        border: "border-green-500/30",
        text: "text-green-400",
      };
    default:
      return {
        bg: "bg-gray-900/30",
        border: "border-gray-500/30",
        text: "text-gray-400",
      };
  }
};

export default function TransactionsTab() {
  const t = useTranslations("PROFILE");
  const locale = useLocale();
  const { data: transactions, isLoading } = useUserTransactionsQuery();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
    column: "createdAt",
    direction: "descending",
  });
  const [selectedReasons, setSelectedReasons] = useState<Set<string>>(
    new Set(ALL_REASONS),
  );
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [copiedTradeId, setCopiedTradeId] = useState<string | null>(null);
  const [expandedRelativeGroups, setExpandedRelativeGroups] = useState<
    Set<string>
  >(new Set());

  const toggleExpand = (txId: number, tradeId: string | null) => {
    if (!tradeId) return;
    const key = String(txId);
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleReason = (reason: string, checked: boolean) => {
    setSelectedReasons((prev) => {
      const next = new Set(prev);
      if (checked) next.add(reason);
      else next.delete(reason);
      return next;
    });
  };

  const handleSortChange = (descriptor: SortDescriptor) => {
    if (descriptor.column === "createdAt") {
      setSortDescriptor(descriptor);
    }
  };

  const toggleRelativeGroup = (groupKey: string) => {
    setExpandedRelativeGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  const { primaryTxIds, relativeCountByGroup } = useMemo(() => {
    if (!transactions) {
      return {
        primaryTxIds: new Set<number>(),
        relativeCountByGroup: new Map<string, number>(),
      };
    }

    return buildTransactionGrouping(transactions, selectedReasons);
  }, [transactions, selectedReasons]);

  const filteredTransactions = useMemo(() => {
    if (!transactions) return [];
    return transactions.filter((tx) => {
      if (!selectedReasons.has(tx.reason)) return false;

      const groupKey = getTransactionGroupKey(tx);

      if (
        tx.tradeId &&
        !primaryTxIds.has(tx.id) &&
        !expandedRelativeGroups.has(groupKey)
      ) {
        return false;
      }

      return true;
    });
  }, [transactions, selectedReasons, primaryTxIds, expandedRelativeGroups]);

  const sortedTransactions = useMemo(() => {
    return [...filteredTransactions].sort((a, b) => {
      const aVal = new Date(a.createdAt ?? 0).getTime();
      const bVal = new Date(b.createdAt ?? 0).getTime();
      return sortDescriptor.direction === "ascending"
        ? aVal - bVal
        : bVal - aVal;
    });
  }, [filteredTransactions, sortDescriptor]);

  const pageCount = Math.max(
    1,
    Math.ceil(sortedTransactions.length / pageSize),
  );

  const pagedTransactions = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedTransactions.slice(start, start + pageSize);
  }, [sortedTransactions, page, pageSize]);

  const pageNumbers = useMemo(
    () => generatePageNumbers(page, pageCount),
    [page, pageCount],
  );

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const copyTradeId = async (tradeId: string) => {
    if (!navigator.clipboard) return;

    try {
      await navigator.clipboard.writeText(tradeId);
      toast.success(t("TRANSACTIONS.COPY_SUCCESS_TITLE"), {
        description: t("TRANSACTIONS.COPY_SUCCESS_DESC"),
      });
      setCopiedTradeId(tradeId);
      window.setTimeout(() => {
        setCopiedTradeId((current) => (current === tradeId ? null : current));
      }, 1500);
    } catch (error) {
      console.error("Failed to copy trade ID:", error);
      toast.danger(t("TRANSACTIONS.COPY_FAILED_TITLE"), {
        description: t("TRANSACTIONS.COPY_FAILED_DESC"),
      });
    }
  };

  const reasonOptions = useMemo(
    () =>
      ALL_REASONS.map((reason) => ({
        key: reason,
        label: reason,
        accentClassName: getReasonColor(reason).text.replace("text-", "bg-"),
      })),
    [],
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  if (!transactions?.length) {
    return (
      <motion.div
        animate={{ opacity: 1 }}
        className="p-8 bg-[#0A0A0B] border border-[#1A1A1D]/50 rounded-xl text-center will-change-[opacity]"
        initial={{ opacity: 0 }}
      >
        <p className="text-gray-400">{t("TRANSACTIONS.EMPTY")}</p>
      </motion.div>
    );
  }

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-4 will-change-transform"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.3 }}
    >
      <Table className={tableSurfaceClassName} variant="primary">
        <Table.ScrollContainer>
          <Table.Content
            aria-label={t("TRANSACTIONS.TABLE_ARIA")}
            sortDescriptor={sortDescriptor}
            onSortChange={handleSortChange}
          >
            <Table.Header>
              <Table.Column className={`w-10 ${tableHeaderColumnClassName}`} />
              <Table.Column
                isRowHeader
                allowsSorting
                className={tableHeaderColumnClassName}
                id="createdAt"
              >
                {({ sortDirection }) => (
                  <TableSortableColumnHeader sortDirection={sortDirection}>
                    {t("TRANSACTIONS.COLUMNS.DATE")}
                  </TableSortableColumnHeader>
                )}
              </Table.Column>
              <Table.Column className={tableHeaderColumnClassName}>
                {t("TRANSACTIONS.COLUMNS.AMOUNT")}
              </Table.Column>
              <Table.Column className={tableHeaderColumnClassName}>
                <TableFilterPopover
                  label={t("TRANSACTIONS.COLUMNS.REASON")}
                  options={reasonOptions}
                  selectedKeys={selectedReasons}
                  title={t("TRANSACTIONS.FILTER_BY_REASON")}
                  onToggle={toggleReason}
                />
              </Table.Column>
              <Table.Column className={tableHeaderColumnClassName}>
                {t("TRANSACTIONS.COLUMNS.STARTING")}
              </Table.Column>
              <Table.Column className={tableHeaderColumnClassName}>
                {t("TRANSACTIONS.COLUMNS.ENDING")}
              </Table.Column>
              <Table.Column className={tableHeaderColumnClassName}>
                {t("TRANSACTIONS.COLUMNS.RELATED")}
              </Table.Column>
            </Table.Header>
            <Table.Body>
              {pagedTransactions.flatMap((tx) => {
                const reasonColors = getReasonColor(tx.reason);
                const amountColor = getAmountColor(tx.amount);
                const tradeId = tx.tradeId;
                const groupKey = getTransactionGroupKey(tx);
                const isMainTrade = !!tradeId && primaryTxIds.has(tx.id);
                const isRelativeTrade = !!tradeId && !primaryTxIds.has(tx.id);
                const expandable = !!tradeId;
                const isExpanded = expandedRows.has(String(tx.id));
                const relativeCount = tradeId
                  ? (relativeCountByGroup.get(groupKey) ?? 0)
                  : 0;

                const rows = [
                  <Table.Row
                    key={tx.id}
                    className={`transition-colors hover:bg-white/[0.03] ${expandable ? "cursor-pointer" : ""}`}
                    onClick={() => {
                      if (expandable) {
                        toggleExpand(tx.id, tradeId);
                      }
                    }}
                  >
                    <Table.Cell>
                      <button
                        className={`flex w-full items-center gap-1.5 ${expandable ? "cursor-pointer" : ""}`}
                        disabled={!expandable}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleExpand(tx.id, tradeId);
                        }}
                      >
                        <span
                          className={`h-5 w-0.5 shrink-0 rounded-full ${expandable ? "bg-blue-500" : "bg-transparent"}`}
                        />
                        {expandable ? (
                          isExpanded ? (
                            <CaretDownIcon
                              className="text-white/38"
                              size={16}
                            />
                          ) : (
                            <CaretRightIcon
                              className="text-white/38"
                              size={16}
                            />
                          )
                        ) : (
                          <span className="w-4" />
                        )}
                      </button>
                    </Table.Cell>
                    <Table.Cell>
                      <span className="text-xs text-white/52">
                        {formatDate(tx.createdAt, locale)}
                      </span>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex items-center gap-1">
                        <CoinIcon className="h-4 w-4" />
                        <span
                          className={`font-mono text-sm font-medium ${amountColor}`}
                        >
                          {formatAmount(tx.amount)}
                        </span>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${reasonColors.bg} ${reasonColors.border} ${reasonColors.text}`}
                      >
                        {tx.reason}
                      </span>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex items-center gap-1">
                        <CoinIcon className="h-3 w-3 opacity-60" />
                        <span className="text-xs font-mono text-white/52">
                          {parseFloat(String(tx.startingSiteBalance)).toFixed(
                            2,
                          )}
                        </span>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex items-center gap-1">
                        <CoinIcon className="h-3 w-3 opacity-60" />
                        <span className="text-xs font-mono text-white/52">
                          {parseFloat(String(tx.endingSiteBalance)).toFixed(2)}
                        </span>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      {isMainTrade && tradeId ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            className="cursor-copy font-mono text-xs text-accent/80 transition-colors hover:text-accent"
                            title={
                              copiedTradeId === tradeId
                                ? t("TRANSACTIONS.COPY_SUCCESS_TITLE")
                                : tradeId
                            }
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void copyTradeId(tradeId);
                            }}
                          >
                            {tradeId.slice(0, 8)}...
                          </button>
                          {tx.botTradeId != null && (
                            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-white/52">
                              {t("TRANSACTIONS.RELATED_BOT", {
                                id: String(tx.botTradeId),
                              })}
                            </span>
                          )}
                          {relativeCount > 0 && (
                            <button
                              className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-white/52 transition-colors hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-white"
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleRelativeGroup(groupKey);
                              }}
                            >
                              {expandedRelativeGroups.has(groupKey)
                                ? t("TRANSACTIONS.HIDE_RELATED")
                                : t("TRANSACTIONS.RELATED_COUNT", {
                                    count: relativeCount,
                                  })}
                            </button>
                          )}
                        </div>
                      ) : isRelativeTrade ? (
                        <div className="flex items-center gap-1 text-white/36">
                          <span className="text-xs">-&gt;</span>
                          <span className="text-xs font-mono">
                            {tx.botTradeId != null
                              ? t("TRANSACTIONS.RELATED_BOT", {
                                  id: String(tx.botTradeId),
                                })
                              : tradeId
                                ? tradeId.slice(0, 8)
                                : t("TRANSACTIONS.RELATED_NONE")}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-white/36">
                          {t("TRANSACTIONS.RELATED_NONE")}
                        </span>
                      )}
                    </Table.Cell>
                  </Table.Row>,
                ];

                if (isExpanded && tx.tradeId) {
                  rows.push(
                    <Table.Row
                      key={`${tx.id}-expanded`}
                      className={tableExpandedRowClassName}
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
        <Table.Footer className={tableFooterClassName}>
          <div className={tableFooterLayoutClassName}>
            <div className={tableMetaTextClassName}>
              {t("TRANSACTIONS.SHOWING_RANGE", {
                start: (page - 1) * pageSize + 1,
                end: Math.min(page * pageSize, sortedTransactions.length),
                total: sortedTransactions.length,
              })}
              {sortedTransactions.length !== transactions.length && (
                <span className={tableMetaMutedClassName}>
                  {t("TRANSACTIONS.SHOWING_TOTAL", {
                    total: transactions.length,
                  })}
                </span>
              )}
            </div>
            <div className={tableFooterControlsClassName}>
              <Select
                aria-label={t("TRANSACTIONS.ROWS_PER_PAGE_ARIA")}
                className="w-full sm:w-36"
                value={String(pageSize)}
                onChange={(value) => {
                  const selectedValue = Array.isArray(value) ? value[0] : value;
                  const parsed = parseInt(
                    String(selectedValue ?? pageSize),
                    10,
                  );
                  handlePageSizeChange(Number.isFinite(parsed) ? parsed : 10);
                }}
              >
                <Select.Trigger className={tableSelectTriggerClassName}>
                  <Select.Value className="text-white/82" />
                  <Select.Indicator className="text-white/62" />
                </Select.Trigger>
                <Select.Popover className={tableSelectPopoverClassName}>
                  <ListBox className="p-1">
                    {PAGE_SIZE_OPTIONS.map((count) => (
                      <ListBox.Item
                        key={count}
                        className={tableSelectItemClassName}
                        id={String(count)}
                        textValue={t("TRANSACTIONS.ROWS_LABEL", { count })}
                      >
                        {t("TRANSACTIONS.ROWS_LABEL", {
                          count,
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
                      isDisabled={page <= 1}
                      onPress={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <Pagination.PreviousIcon />
                      <span>{t("TRANSACTIONS.PREVIOUS")}</span>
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
                      isDisabled={page >= pageCount}
                      onPress={() => setPage((p) => Math.min(pageCount, p + 1))}
                    >
                      <span>{t("TRANSACTIONS.NEXT")}</span>
                      <Pagination.NextIcon />
                    </Pagination.Next>
                  </Pagination.Item>
                </Pagination.Content>
              </Pagination>
            </div>
          </div>
        </Table.Footer>
      </Table>
    </motion.div>
  );
}
