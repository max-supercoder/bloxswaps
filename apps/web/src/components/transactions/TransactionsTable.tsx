"use client";

import type { SiteBalanceTransaction } from "@bloxswaps/database";
import type { SortDescriptor } from "@heroui/react";
import { cn, ListBox, Modal, Pagination, Select, Table } from "@heroui/react";
import {
  CaretRightIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { TransactionResponseDto } from "@web/src/@types/api.responses";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { generatePageNumbers } from "@web/src/components/ui/pagination/pagination-utils";
import { TableFilterPopover } from "@web/src/components/ui/table/table-filter-popover";
import { TableSortableColumnHeader } from "@web/src/components/ui/table/table-sortable-column-header";
import {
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

const flatTableClassName = "border-0 bg-transparent shadow-none";
const flatHeaderClassName =
  "border-b border-white/[0.06] bg-transparent [&>tr]:bg-transparent";
const flatColumnClassName =
  "px-3 py-2 text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40";
const flatRowClassName =
  "group/row cursor-pointer select-none border-b border-white/[0.04] bg-transparent transition-colors hover:bg-white/[0.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/20 data-[hovered=true]:bg-white/[0.02]";
const flatCellClassName =
  "bg-transparent! rounded-none! px-3 py-3 align-middle";
const flatColumnResizerClassName =
  "bg-white/[0.06] hover:bg-accent/60 data-[resizing=true]:bg-accent";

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
  const [activeTx, setActiveTx] = useState<TransactionResponseDto | null>(null);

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
    setPage(1);
  };

  const filteredTransactions = useMemo(() => {
    const search = tradeIdSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (!selectedReasons.has(tx.reason)) return false;
      if (search) {
        if (!tx.tradeId) return false;
        if (!tx.tradeId.toLowerCase().includes(search)) return false;
      }
      return true;
    });
  }, [transactions, selectedReasons, tradeIdSearch]);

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

  const activeReasonColors = activeTx
    ? getTransactionReasonColor(activeTx.reason)
    : null;
  const activeAmountColor = activeTx
    ? getTransactionAmountColor(activeTx.amount)
    : "";

  return (
    <Table className={flatTableClassName} variant="primary">
      <div className="flex flex-col gap-3 px-1 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-semibold text-foreground">
          {t("TABLE_ARIA")}
        </h2>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <TableFilterPopover
            label={t("COLUMNS.TYPE")}
            options={reasonOptions}
            selectedKeys={selectedReasons}
            title={t("FILTER_BY_REASON")}
            onToggle={toggleReason}
          />
          <div className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-transparent bg-white/[0.03] px-3 transition-colors focus-within:border-white/15 hover:bg-white/[0.05] sm:w-72">
            <MagnifyingGlassIcon
              className="shrink-0 text-foreground/50"
              size={14}
            />
            <input
              aria-label={t("SEARCH_TRADE_ID_TITLE")}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent font-mono text-xs text-foreground/90 outline-none placeholder:text-foreground/40"
              placeholder={t("SEARCH_TRADE_ID_PLACEHOLDER")}
              spellCheck={false}
              type="text"
              value={tradeIdSearch}
              onChange={(event) => {
                setTradeIdSearch(event.target.value);
                setPage(1);
              }}
            />
            {tradeIdSearch ? (
              <button
                aria-label="Clear search"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-foreground/50 transition-colors hover:bg-white/10 hover:text-foreground"
                type="button"
                onClick={() => setTradeIdSearch("")}
              >
                <XIcon size={12} weight="bold" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <Table.ResizableContainer className="hidden min-h-[560px] w-full md:block">
        <Table.Content
          aria-label={t("TABLE_ARIA")}
          className="min-w-[640px]"
          sortDescriptor={sortDescriptor}
          onSortChange={handleSortChange}
        >
          <Table.Header className={flatHeaderClassName}>
            <Table.Column
              className={flatColumnClassName}
              defaultWidth="1fr"
              id="type"
              isRowHeader
              minWidth={130}
            >
              {t("COLUMNS.TYPE")}
              <Table.ColumnResizer className={flatColumnResizerClassName} />
            </Table.Column>
            <Table.Column
              allowsSorting
              className={flatColumnClassName}
              defaultWidth="2fr"
              id="createdAt"
              minWidth={170}
            >
              {({ sortDirection }) => (
                <>
                  <TableSortableColumnHeader sortDirection={sortDirection}>
                    {t("COLUMNS.DATE")}
                  </TableSortableColumnHeader>
                  <Table.ColumnResizer className={flatColumnResizerClassName} />
                </>
              )}
            </Table.Column>
            <Table.Column
              className={flatColumnClassName}
              defaultWidth="1.5fr"
              id="amount"
              minWidth={130}
            >
              {t("COLUMNS.AMOUNT")}
              <Table.ColumnResizer className={flatColumnResizerClassName} />
            </Table.Column>
            <Table.Column
              className={cn(flatColumnClassName, "text-right")}
              defaultWidth="1fr"
              id="actions"
              minWidth={130}
            >
              <span className="sr-only">{t("SHOW_DETAILS")}</span>
            </Table.Column>
          </Table.Header>
          <Table.Body
            renderEmptyState={() => (
              <div className="flex min-h-[320px] items-center justify-center px-6 text-sm text-foreground/60">
                {t("NO_MATCHES")}
              </div>
            )}
          >
            {pagedTransactions.map((tx) => {
              const reasonColors = getTransactionReasonColor(tx.reason);
              const amountColor = getTransactionAmountColor(tx.amount);

              return (
                <Table.Row
                  key={tx.id}
                  className={flatRowClassName}
                  id={String(tx.id)}
                  onAction={() => setActiveTx(tx)}
                >
                  <Table.Cell className={flatCellClassName}>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        reasonColors.bg,
                        reasonColors.text,
                      )}
                    >
                      {tx.reason}
                    </span>
                  </Table.Cell>
                  <Table.Cell className={flatCellClassName}>
                    <span className="text-xs text-foreground/70 tabular-nums">
                      {formatTransactionDate(tx.createdAt, locale)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className={flatCellClassName}>
                    <div className="flex items-center gap-1">
                      <CoinIcon className="h-4 w-4" />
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
                  <Table.Cell className={cn(flatCellClassName, "text-right")}>
                    <span className="inline-flex items-center gap-1 text-xs text-foreground/50 transition-colors group-hover/row:text-accent">
                      <span>{t("SHOW_DETAILS")}</span>
                      <CaretRightIcon size={12} />
                    </span>
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ResizableContainer>
      <div className="flex min-h-[320px] flex-col md:hidden">
        {pagedTransactions.length === 0 ? (
          <div className="flex min-h-[320px] flex-1 items-center justify-center px-6 text-sm text-foreground/60">
            {t("NO_MATCHES")}
          </div>
        ) : (
          pagedTransactions.map((tx) => {
            const reasonColors = getTransactionReasonColor(tx.reason);
            const amountColor = getTransactionAmountColor(tx.amount);

            return (
              <button
                key={tx.id}
                className="group flex w-full flex-col gap-2 border-b border-white/[0.04] py-3 text-left transition-colors hover:bg-white/[0.02]"
                type="button"
                onClick={() => setActiveTx(tx)}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      reasonColors.bg,
                      reasonColors.text,
                    )}
                  >
                    {tx.reason}
                  </span>
                  <div className="flex items-center gap-1">
                    <CoinIcon className="h-4 w-4" />
                    <span
                      className={cn(
                        "font-mono text-sm font-medium tabular-nums",
                        amountColor,
                      )}
                    >
                      {formatTransactionAmount(tx.amount)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-foreground/60 tabular-nums">
                    {formatTransactionDate(tx.createdAt, locale)}
                  </span>
                  <CaretRightIcon
                    className="text-foreground/40 transition-colors group-hover:text-accent"
                    size={12}
                  />
                </div>
              </button>
            );
          })
        )}
      </div>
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
      <Modal>
        <Modal.Backdrop
          isOpen={!!activeTx}
          variant="blur"
          onOpenChange={(open) => {
            if (!open) setActiveTx(null);
          }}
        >
          <Modal.Container scroll="inside" size="lg">
            <Modal.Dialog className="bg-overlay/95 border border-white/10 shadow-2xl">
              <Modal.CloseTrigger />
              <Modal.Header className="pr-10">
                <Modal.Heading>{t("MODAL_TITLE")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="px-5 pb-5">
                {activeTx && activeReasonColors ? (
                  <>
                    <div className="flex flex-col">
                      {[
                        {
                          label: t("COLUMNS.TYPE"),
                          value: (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                activeReasonColors.bg,
                                activeReasonColors.text,
                              )}
                            >
                              {activeTx.reason}
                            </span>
                          ),
                        },
                        {
                          label: t("COLUMNS.DATE"),
                          value: (
                            <span className="text-xs text-foreground/80 tabular-nums">
                              {formatTransactionDate(
                                activeTx.createdAt,
                                locale,
                              )}
                            </span>
                          ),
                        },
                        {
                          label: t("COLUMNS.AMOUNT"),
                          value: (
                            <span className="inline-flex items-center gap-1">
                              <CoinIcon className="h-4 w-4" />
                              <span
                                className={cn(
                                  "font-mono text-sm font-medium tabular-nums",
                                  activeAmountColor,
                                )}
                              >
                                {formatTransactionAmount(activeTx.amount)}
                              </span>
                            </span>
                          ),
                        },
                        {
                          label: t("COLUMNS.STARTING"),
                          value: (
                            <span className="font-mono text-xs text-foreground/70 tabular-nums">
                              {Number.parseFloat(
                                String(activeTx.startingSiteBalance),
                              ).toFixed(2)}
                            </span>
                          ),
                        },
                        {
                          label: t("COLUMNS.ENDING"),
                          value: (
                            <span className="font-mono text-xs text-foreground/70 tabular-nums">
                              {Number.parseFloat(
                                String(activeTx.endingSiteBalance),
                              ).toFixed(2)}
                            </span>
                          ),
                        },
                      ].map(({ label, value }) => (
                        <div
                          key={label}
                          className="flex items-center justify-between py-3 [&:not(:last-child)]:border-b [&:not(:last-child)]:border-white/[0.04]"
                        >
                          <span className="text-[11px] uppercase tracking-[0.08em] text-foreground/40">
                            {label}
                          </span>
                          <div>{value}</div>
                        </div>
                      ))}
                    </div>
                    {activeTx.tradeId ? (
                      <div className="mt-2 pt-4">
                        <div className="h-px bg-linear-to-r from-transparent via-white/[0.08] to-transparent" />
                        <p className="mt-4 mb-3 text-[11px] uppercase tracking-[0.08em] text-foreground/40">
                          {t("MODAL_TRADE_DETAILS")}
                        </p>
                        {renderTradeDetails({
                          botTradeId: activeTx.botTradeId,
                          tradeId: activeTx.tradeId,
                        })}
                      </div>
                    ) : null}
                  </>
                ) : null}
              </Modal.Body>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </Table>
  );
}
