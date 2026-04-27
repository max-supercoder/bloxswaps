"use client";

import type { SiteBalanceTransaction } from "@bloxswaps/database";
import type { SortDescriptor } from "@heroui/react";
import {
  cn,
  ListBox,
  Pagination,
  ScrollShadow,
  Select,
  Table,
} from "@heroui/react";
import { CaretRightIcon } from "@phosphor-icons/react";
import type { TransactionResponseDto } from "@web/src/@types/api.responses";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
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
import {
  buildTransactionGrouping,
  getTransactionGroupKey,
} from "@web/src/components/ui/table/transaction-grouping";
import { PAGE_SIZE_OPTIONS } from "@web/src/lib/constants";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import {
  ALL_REASONS,
  formatTransactionAmount,
  formatTransactionDate,
  getTransactionAmountColor,
  getTransactionReasonColor,
} from "./utils";

interface RenderTradeDetailsArgs {
  tradeId: SiteBalanceTransaction["tradeId"];
  botTradeId: SiteBalanceTransaction["botTradeId"];
}

interface TransactionsTableProps {
  transactions: TransactionResponseDto[];
  renderTradeDetails: (args: RenderTradeDetailsArgs) => ReactNode;
}

export function TransactionsTable({
  transactions,
  renderTradeDetails,
}: TransactionsTableProps) {
  const t = useTranslations("PROFILE.TRANSACTIONS");
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
    column: "createdAt",
    direction: "descending",
  });
  const [selectedReasons, setSelectedReasons] = useState<Set<string>>(
    new Set(ALL_REASONS),
  );
  const [tradeIdSearch, setTradeIdSearch] = useState("");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const toggleExpand = (
    txId: SiteBalanceTransaction["id"],
    tradeId: SiteBalanceTransaction["tradeId"],
  ) => {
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

  const { primaryTxIds, primaryTxIdByGroup } = useMemo(
    () => buildTransactionGrouping(transactions, selectedReasons),
    [transactions, selectedReasons],
  );

  const filteredTransactions = useMemo(() => {
    const search = tradeIdSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (!selectedReasons.has(tx.reason)) return false;
      if (search) {
        if (!tx.tradeId) return false;
        if (!tx.tradeId.toLowerCase().includes(search)) return false;
      }
      if (tx.tradeId && !primaryTxIds.has(tx.id)) {
        const groupKey = getTransactionGroupKey(tx);
        const primaryId = primaryTxIdByGroup.get(groupKey);
        if (primaryId == null || !expandedRows.has(String(primaryId))) {
          return false;
        }
      }
      return true;
    });
  }, [
    transactions,
    selectedReasons,
    tradeIdSearch,
    primaryTxIds,
    primaryTxIdByGroup,
    expandedRows,
  ]);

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

  const pageNumbers = useMemo(
    () => generatePageNumbers(page, pageCount),
    [page, pageCount],
  );

  const pagedTransactions = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedTransactions.slice(start, start + pageSize);
  }, [sortedTransactions, page, pageSize]);

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const handleSortChange = (descriptor: SortDescriptor) => {
    if (descriptor.column === "createdAt") {
      setSortDescriptor(descriptor);
    }
  };

  const reasonOptions = useMemo(
    () => ALL_REASONS.map((reason) => ({ key: reason, label: reason })),
    [],
  );

  const buildRows = () => {
    const rows: React.ReactElement[] = [];

    for (const tx of pagedTransactions) {
      const reasonColors = getTransactionReasonColor(tx.reason);
      const amountColor = getTransactionAmountColor(tx.amount);
      const tradeId = tx.tradeId;
      const isMainTrade = !!tradeId && primaryTxIds.has(tx.id);
      const isRelativeTrade = !!tradeId && !primaryTxIds.has(tx.id);
      const expandable = isMainTrade;
      const isExpanded = expandedRows.has(String(tx.id));

      rows.push(
        <Table.Row
          key={tx.id}
          aria-expanded={expandable ? isExpanded : undefined}
          className={cn(
            "group/row transition-colors hover:bg-white/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/30",
            expandable && "cursor-pointer select-none",
            isRelativeTrade && "bg-white/[0.015]",
          )}
          id={String(tx.id)}
          onAction={expandable ? () => toggleExpand(tx.id, tradeId) : undefined}
        >
          <Table.Cell>
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "w-0.5 h-5 rounded-full shrink-0",
                  isMainTrade && "bg-blue-500",
                  isRelativeTrade && "bg-white/20",
                )}
              />
              {isMainTrade ? (
                <CaretRightIcon
                  className={cn(
                    "text-white/40 transition-all group-hover/row:text-white/80",
                    isExpanded && "rotate-90 text-white/80",
                  )}
                  size={16}
                />
              ) : (
                <span className="w-4" />
              )}
            </div>
          </Table.Cell>
          <Table.Cell>
            <span className="text-xs text-white/60 tabular-nums">
              {formatTransactionDate(tx.createdAt, locale)}
            </span>
          </Table.Cell>
          <Table.Cell>
            <div className="flex items-center gap-1">
              <CoinIcon className="w-4 h-4" />
              <span
                className={cn(
                  "font-mono text-sm font-medium tabular-nums",
                  amountColor,
                )}
              >
                {formatTransactionAmount(tx.amount)}
              </span>
            </div>
          </Table.Cell>
          <Table.Cell>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                reasonColors.bg,
                reasonColors.border,
                reasonColors.text,
              )}
            >
              {tx.reason}
            </span>
          </Table.Cell>
          <Table.Cell>
            <span className="text-xs text-white/60 font-mono tabular-nums">
              {Number.parseFloat(String(tx.startingSiteBalance)).toFixed(2)}
            </span>
          </Table.Cell>
          <Table.Cell>
            <span className="text-xs text-white/60 font-mono tabular-nums">
              {Number.parseFloat(String(tx.endingSiteBalance)).toFixed(2)}
            </span>
          </Table.Cell>
        </Table.Row>,
      );

      if (isExpanded && tx.tradeId) {
        rows.push(
          <Table.Row
            key={`${tx.id}-expanded`}
            className={tableExpandedRowClassName}
          >
            <Table.Cell className="p-0" colSpan={6}>
              {renderTradeDetails({
                botTradeId: tx.botTradeId,
                tradeId: tx.tradeId,
              })}
            </Table.Cell>
          </Table.Row>,
        );
      }
    }

    return rows;
  };

  return (
    <Table variant="primary">
      <ScrollShadow
        className="min-h-[480px] w-full"
        orientation="horizontal"
        size={30}
      >
        <Table.Content
          aria-label={t("TABLE_ARIA")}
          className="min-w-[720px]"
          sortDescriptor={sortDescriptor}
          onSortChange={handleSortChange}
        >
          <Table.Header>
            <Table.Column className="w-10">
              <TableSearchPopover
                ariaLabel={t("SEARCH_TRADE_ID_TITLE")}
                placeholder={t("SEARCH_TRADE_ID_PLACEHOLDER")}
                title={t("SEARCH_TRADE_ID_TITLE")}
                value={tradeIdSearch}
                onChange={(value) => {
                  setTradeIdSearch(value);
                  setPage(1);
                }}
              />
            </Table.Column>
            <Table.Column isRowHeader allowsSorting id="createdAt">
              {({ sortDirection }) => (
                <TableSortableColumnHeader sortDirection={sortDirection}>
                  {t("COLUMNS.DATE")}
                </TableSortableColumnHeader>
              )}
            </Table.Column>
            <Table.Column>{t("COLUMNS.AMOUNT")}</Table.Column>
            <Table.Column>
              <TableFilterPopover
                label={t("COLUMNS.REASON")}
                options={reasonOptions}
                selectedKeys={selectedReasons}
                title={t("FILTER_BY_REASON")}
                onToggle={toggleReason}
              />
            </Table.Column>
            <Table.Column>{t("COLUMNS.STARTING")}</Table.Column>
            <Table.Column>{t("COLUMNS.ENDING")}</Table.Column>
          </Table.Header>
          <Table.Body
            renderEmptyState={() => (
              <div className="flex min-h-[320px] items-center justify-center px-6 text-sm text-foreground/60">
                {t("NO_MATCHES")}
              </div>
            )}
          >
            {buildRows()}
          </Table.Body>
        </Table.Content>
      </ScrollShadow>
      <Table.Footer className={tableFooterClassName}>
        <div className={tableFooterLayoutClassName}>
          <div className={tableMetaTextClassName}>
            {t("SHOWING_RANGE", {
              start: (page - 1) * pageSize + 1,
              end: Math.min(page * pageSize, sortedTransactions.length),
              total: sortedTransactions.length,
            })}
            {sortedTransactions.length !== transactions.length && (
              <span className={tableMetaMutedClassName}>
                {t("SHOWING_TOTAL", {
                  total: transactions.length,
                })}
              </span>
            )}
          </div>
          <div className={tableFooterControlsClassName}>
            <Select
              aria-label={t("ROWS_PER_PAGE_ARIA")}
              className="w-full sm:w-36"
              value={String(pageSize)}
              onChange={(value) => {
                const selectedValue = Array.isArray(value) ? value[0] : value;
                const parsed = Number.parseInt(
                  String(selectedValue ?? pageSize),
                  10,
                );
                handlePageSizeChange(Number.isFinite(parsed) ? parsed : 10);
              }}
            >
              <Select.Trigger className={tableSelectTriggerClassName}>
                <Select.Value className="text-foreground/80" />
                <Select.Indicator className="text-foreground/60" />
              </Select.Trigger>
              <Select.Popover className={tableSelectPopoverClassName}>
                <ListBox className="p-1">
                  {PAGE_SIZE_OPTIONS.map((n) => (
                    <ListBox.Item
                      key={n}
                      className={tableSelectItemClassName}
                      id={String(n)}
                      textValue={t("ROWS_LABEL", { count: n })}
                    >
                      {t("ROWS_LABEL", {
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
                    isDisabled={page <= 1}
                    onPress={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <Pagination.PreviousIcon />
                    <span>{t("PREVIOUS")}</span>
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
                    <span>{t("NEXT")}</span>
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
