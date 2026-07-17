"use client";

import type { TradeCancelReason } from "@bloxswaps/database";
import type { TradeResponseDto } from "@bloxswaps/dto";
import type { SortDescriptor } from "@heroui/react";
import {
  cn,
  ListBox,
  Modal,
  Pagination,
  Select,
  Table,
  Tooltip,
  toast,
} from "@heroui/react";
import {
  ArrowRightIcon,
  CaretRightIcon,
  CheckIcon,
  CopyIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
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
import { useSiteItemsMap } from "@web/src/hooks/inventory/useSiteItemsMap";
import type { SiteItemMeta } from "@web/src/lib/cache/site-items-store";
import { PAGE_SIZE_OPTIONS } from "@web/src/lib/constants";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { BotTradeDetails } from "./BotTradeDetails";
import { ALL_STATUSES, formatDate, getTradeStatusColor } from "./utils";

const MAX_VISIBLE_ITEMS = 4;

type TradeItem = TradeResponseDto["botTrades"][number]["items"][number];

function formatTooltipPrice(
  value: TradeItem["price"][keyof TradeItem["price"]],
) {
  if (value == null) return null;
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function TradeItemIcon({
  item,
  itemDetails,
}: {
  item: TradeItem;
  itemDetails: SiteItemMeta | undefined;
}) {
  const baseName = itemDetails?.displayName || "Unknown item";
  const name = itemDetails?.chroma ? `Chroma ${baseName}` : baseName;
  const rawPrice =
    item.tradeRole === "USER"
      ? (item.price?.buyPrice ?? item.price?.sellPrice)
      : (item.price?.sellPrice ?? item.price?.buyPrice);
  const price = formatTooltipPrice(rawPrice);

  return (
    <Tooltip delay={200}>
      <Tooltip.Trigger className="relative inline-flex shrink-0">
        <Image
          alt={itemDetails?.displayName || item.itemDetailsId}
          className="h-8 w-8 shrink-0 rounded-md bg-white/[0.03] object-contain p-0.5"
          height={32}
          src={itemDetails?.image || fallbackImage}
          width={32}
        />
        {item.quantity > 1 ? (
          <span className="-bottom-1 -right-1 absolute rounded-full bg-black/80 px-1 font-mono text-[9px] font-semibold text-foreground/90 leading-tight">
            x{item.quantity}
          </span>
        ) : null}
      </Tooltip.Trigger>
      <Tooltip.Content className="whitespace-nowrap rounded-lg border border-white/10 bg-overlay/95 px-2.5 py-1.5 shadow-xl backdrop-blur-md">
        <div className="flex flex-col gap-0.5 whitespace-nowrap">
          <span className="whitespace-nowrap text-xs font-medium text-foreground">
            {name}
            {item.quantity > 1 ? (
              <span className="ml-1 text-foreground/60">× {item.quantity}</span>
            ) : null}
          </span>
          {price ? (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-foreground/60">
              <CoinIcon className="h-3 w-3" />
              {price}
            </span>
          ) : null}
        </div>
      </Tooltip.Content>
    </Tooltip>
  );
}

function TradeItemsCluster({
  items,
  itemsMap,
  maxVisible = MAX_VISIBLE_ITEMS,
  wrap = false,
}: {
  items: TradeItem[];
  itemsMap: ReadonlyMap<string, SiteItemMeta>;
  maxVisible?: number;
  wrap?: boolean;
}) {
  if (items.length === 0) {
    return <span className="text-[11px] text-foreground/30 italic">—</span>;
  }

  const visible = items.slice(0, maxVisible);
  const overflow = items.length - visible.length;

  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-1",
        wrap ? "flex-wrap" : "whitespace-nowrap",
      )}
    >
      {visible.map((item) => (
        <TradeItemIcon
          key={item.id}
          item={item}
          itemDetails={itemsMap.get(item.itemDetailsId)}
        />
      ))}
      {overflow > 0 ? (
        <span className="inline-flex h-8 shrink-0 items-center justify-center rounded-md bg-white/[0.05] px-1.5 text-[10px] font-semibold text-foreground/70">
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}

interface TradesTableProps {
  trades: TradeResponseDto[];
}

const flatTableClassName = "border-0 bg-transparent shadow-none";
const flatHeaderClassName =
  "border-b border-white/[0.06] bg-transparent [&>tr]:bg-transparent";
const flatColumnClassName =
  "px-3 py-2 text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40";
const flatRowClassName =
  "group/row cursor-pointer select-none border-b border-white/[0.04] bg-transparent transition-colors hover:bg-white/[0.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/20 data-[hovered=true]:bg-white/[0.02]";
const flatCellClassName =
  "bg-transparent! rounded-none! px-3 py-4 align-middle";
const flatColumnResizerClassName =
  "bg-white/[0.06] hover:bg-accent/60 data-[resizing=true]:bg-accent";

const formatItemValue = (value: TradeResponseDto["userItemsValue"]) =>
  value != null
    ? Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })
    : null;

export function TradesTable({ trades }: TradesTableProps) {
  const t = useTranslations("PAGES.TRADE.TRADE_RESULT");
  const tTable = useTranslations("PROFILE.TRADE_HISTORY_TABLE");
  const [activeTrade, setActiveTrade] = useState<TradeResponseDto | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_OPTIONS[1]);
  const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
    column: "updatedAt",
    direction: "descending",
  });
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(
    new Set(ALL_STATUSES),
  );
  const [tradeIdSearch, setTradeIdSearch] = useState("");
  const [copiedTradeId, setCopiedTradeId] = useState<string | null>(null);
  const itemsMap = useSiteItemsMap();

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
    setPage(1);
  };

  const tradeHaystacks = useMemo(() => {
    const map = new Map<string, string>();
    for (const trade of trades) {
      const parts: string[] = [trade.id.toLowerCase()];
      for (const botTrade of trade.botTrades) {
        for (const item of botTrade.items) {
          const details = itemsMap.get(item.itemDetailsId);
          if (!details?.displayName) continue;
          const name = details.chroma
            ? `Chroma ${details.displayName}`
            : details.displayName;
          parts.push(name.toLowerCase());
          if (details.rarity) parts.push(details.rarity.toLowerCase());
          if (details.type) parts.push(details.type.toLowerCase());
        }
      }
      map.set(trade.id, parts.join(" "));
    }
    return map;
  }, [trades, itemsMap]);

  const filteredTrades = useMemo(() => {
    const tokens = tradeIdSearch
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return trades.filter((tx) => {
      if (!selectedStatuses.has(tx.status)) return false;
      if (tokens.length === 0) return true;
      const haystack = tradeHaystacks.get(tx.id) ?? tx.id.toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }, [trades, selectedStatuses, tradeIdSearch, tradeHaystacks]);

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
  // Clamp so a shrinking result set (filter/refetch) can't strand us on an empty page
  const currentPage = Math.min(page, pageCount);

  const pageNumbers = useMemo(
    () => generatePageNumbers(currentPage, pageCount),
    [currentPage, pageCount],
  );

  const pagedTrades = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedTrades.slice(start, start + pageSize);
  }, [sortedTrades, currentPage, pageSize]);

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

  const activeStatusColors = activeTrade
    ? getTradeStatusColor(activeTrade.status)
    : null;
  const activeUserItemsValue = activeTrade
    ? formatItemValue(activeTrade.userItemsValue)
    : null;
  const activeAppItemsValue = activeTrade
    ? formatItemValue(activeTrade.appItemsValue)
    : null;

  return (
    <>
      <Table className={flatTableClassName} variant="primary">
        <div className="flex flex-col gap-3 px-1 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            {tTable("TABLE_ARIA")}
          </h2>
          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <TableFilterPopover
              label={tTable("COLUMNS.STATUS")}
              options={statusOptions}
              selectedKeys={selectedStatuses}
              title={tTable("FILTER_BY_STATUS")}
              onToggle={toggleStatus}
            />
            <div className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-transparent bg-white/[0.03] px-3 transition-colors focus-within:border-white/15 hover:bg-white/[0.05] sm:w-72">
              <MagnifyingGlassIcon
                className="shrink-0 text-foreground/50"
                size={14}
              />
              <input
                aria-label={tTable("SEARCH_TRADE_ID_TITLE")}
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent font-mono text-xs text-foreground/90 outline-none placeholder:text-foreground/40"
                placeholder={tTable("SEARCH_TRADE_ID_PLACEHOLDER")}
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
            aria-label={tTable("TABLE_ARIA")}
            className="min-w-[900px]"
            sortDescriptor={sortDescriptor}
            onSortChange={handleSortChange}
          >
            <Table.Header className={flatHeaderClassName}>
              <Table.Column
                className={flatColumnClassName}
                defaultWidth="3fr"
                id="details"
                isRowHeader
                minWidth={220}
              >
                Details
                <Table.ColumnResizer className={flatColumnResizerClassName} />
              </Table.Column>
              <Table.Column
                className={flatColumnClassName}
                defaultWidth="1fr"
                id="status"
                minWidth={100}
              >
                {tTable("COLUMNS.STATUS")}
                <Table.ColumnResizer className={flatColumnResizerClassName} />
              </Table.Column>
              <Table.Column
                className={flatColumnClassName}
                defaultWidth="1.5fr"
                id="reason"
                minWidth={140}
              >
                {tTable("COLUMNS.REASON")}
                <Table.ColumnResizer className={flatColumnResizerClassName} />
              </Table.Column>
              <Table.Column
                allowsSorting
                className={flatColumnClassName}
                defaultWidth="1.5fr"
                id="updatedAt"
                minWidth={150}
              >
                {({ sortDirection }) => (
                  <>
                    <TableSortableColumnHeader sortDirection={sortDirection}>
                      {tTable("COLUMNS.UPDATED")}
                    </TableSortableColumnHeader>
                    <Table.ColumnResizer
                      className={flatColumnResizerClassName}
                    />
                  </>
                )}
              </Table.Column>
              <Table.Column
                className={cn(flatColumnClassName, "text-right")}
                defaultWidth="1fr"
                id="actions"
                minWidth={120}
              >
                <span className="sr-only">Details</span>
              </Table.Column>
            </Table.Header>
            <Table.Body
              renderEmptyState={() => (
                <div className="flex min-h-[320px] items-center justify-center px-6 text-sm text-foreground/60">
                  {tTable("NO_MATCHES")}
                </div>
              )}
            >
              {pagedTrades.map((trade) => {
                const statusColors = getTradeStatusColor(trade.status);
                const allItems = trade.botTrades.flatMap((bt) => bt.items);
                const userItems = allItems.filter(
                  (item) => item.tradeRole === "USER",
                );
                const appItems = allItems.filter(
                  (item) => item.tradeRole === "APP",
                );

                return (
                  <Table.Row
                    key={trade.id}
                    className={flatRowClassName}
                    id={trade.id}
                    onAction={() => setActiveTrade(trade)}
                  >
                    <Table.Cell className={flatCellClassName}>
                      <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                        <TradeItemsCluster
                          items={userItems}
                          itemsMap={itemsMap}
                        />
                        <ArrowRightIcon
                          className="shrink-0 text-foreground/40"
                          size={14}
                        />
                        <TradeItemsCluster
                          items={appItems}
                          itemsMap={itemsMap}
                        />
                      </div>
                    </Table.Cell>
                    <Table.Cell className={flatCellClassName}>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          statusColors.bg,
                          statusColors.text,
                        )}
                      >
                        {tTable(`STATUSES.${trade.status}`)}
                      </span>
                    </Table.Cell>
                    <Table.Cell className={flatCellClassName}>
                      {trade.cancelReason ? (
                        <span className="truncate text-xs text-foreground/70">
                          {t(
                            `CANCEL_REASONS.${trade.cancelReason satisfies TradeCancelReason}.TITLE`,
                          )}
                        </span>
                      ) : (
                        <span className="text-xs text-foreground/30">—</span>
                      )}
                    </Table.Cell>
                    <Table.Cell className={flatCellClassName}>
                      <span className="text-xs text-foreground/60 tabular-nums">
                        {formatDate(trade.updatedAt ?? trade.createdAt)}
                      </span>
                    </Table.Cell>
                    <Table.Cell className={cn(flatCellClassName, "text-right")}>
                      <button
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-foreground/60 transition-colors hover:bg-white/[0.04] hover:text-foreground group-hover/row:text-accent"
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setActiveTrade(trade);
                        }}
                      >
                        {tTable("SHOW_DETAILS")}
                      </button>
                    </Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ResizableContainer>
        <div className="flex flex-col md:hidden">
          {pagedTrades.length === 0 ? (
            <div className="flex min-h-[320px] items-center justify-center px-6 text-sm text-foreground/60">
              {tTable("NO_MATCHES")}
            </div>
          ) : (
            pagedTrades.map((trade) => {
              const statusColors = getTradeStatusColor(trade.status);
              const allItems = trade.botTrades.flatMap((bt) => bt.items);
              const userItems = allItems.filter(
                (item) => item.tradeRole === "USER",
              );
              const appItems = allItems.filter(
                (item) => item.tradeRole === "APP",
              );

              return (
                <button
                  key={trade.id}
                  className="group/row flex w-full flex-col gap-2 border-b border-white/[0.04] px-1 py-3 text-left transition-colors hover:bg-white/[0.02]"
                  type="button"
                  onClick={() => setActiveTrade(trade)}
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <TradeItemsCluster
                      items={userItems}
                      itemsMap={itemsMap}
                      maxVisible={2}
                      wrap
                    />
                    <ArrowRightIcon
                      className="shrink-0 text-foreground/40"
                      size={14}
                    />
                    <TradeItemsCluster
                      items={appItems}
                      itemsMap={itemsMap}
                      maxVisible={2}
                      wrap
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.04] pt-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        statusColors.bg,
                        statusColors.text,
                      )}
                    >
                      {tTable(`STATUSES.${trade.status}`)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-foreground/60 tabular-nums">
                        {formatDate(trade.updatedAt ?? trade.createdAt)}
                      </span>
                      <CaretRightIcon
                        className="text-foreground/40 transition-colors group-hover/row:text-accent"
                        size={12}
                        weight="bold"
                      />
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
        <Table.Footer className={tableFooterClassName}>
          <div className={tableFooterLayoutClassName}>
            <div className={tableMetaTextClassName}>
              {tTable("SHOWING_RANGE", {
                start:
                  sortedTrades.length === 0
                    ? 0
                    : (currentPage - 1) * pageSize + 1,
                end: Math.min(currentPage * pageSize, sortedTrades.length),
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
                  const parsed = parseInt(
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
                      isDisabled={currentPage <= 1}
                      onPress={() => setPage(Math.max(1, currentPage - 1))}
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
                          isActive={entry.value === currentPage}
                          onPress={() => setPage(entry.value)}
                        >
                          {entry.value}
                        </Pagination.Link>
                      </Pagination.Item>
                    ),
                  )}
                  <Pagination.Item>
                    <Pagination.Next
                      isDisabled={currentPage >= pageCount}
                      onPress={() =>
                        setPage(Math.min(pageCount, currentPage + 1))
                      }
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

      <Modal>
        <Modal.Backdrop
          isOpen={!!activeTrade}
          variant="blur"
          onOpenChange={(open) => {
            if (!open) setActiveTrade(null);
          }}
        >
          <Modal.Container scroll="inside" size="lg">
            <Modal.Dialog className="border border-white/10 bg-overlay/95 shadow-2xl">
              <Modal.CloseTrigger />
              {activeTrade && activeStatusColors ? (
                <>
                  <Modal.Header className="pr-10">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-foreground/40">
                        Trade
                      </p>
                      <Modal.Heading className="text-lg font-semibold text-foreground">
                        Trade details
                      </Modal.Heading>
                    </div>
                  </Modal.Header>
                  <Modal.Body className="space-y-5 px-4 pb-4">
                    <div className="flex items-center gap-2 border-b border-white/[0.04] pb-3">
                      <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                        ID
                      </span>
                      <code className="min-w-0 flex-1 truncate font-mono text-xs text-foreground/80">
                        {activeTrade.id}
                      </code>
                      <button
                        aria-label={tTable("COPY_SUCCESS_TITLE")}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-foreground/50 transition-colors hover:bg-white/10 hover:text-foreground"
                        type="button"
                        onClick={() => void copyTradeId(activeTrade.id)}
                      >
                        {copiedTradeId === activeTrade.id ? (
                          <CheckIcon
                            className="text-success"
                            size={12}
                            weight="bold"
                          />
                        ) : (
                          <CopyIcon size={12} />
                        )}
                      </button>
                    </div>

                    <div className="flex flex-col">
                      {activeTrade.user && (
                        <div className="flex items-center justify-between gap-3 border-b border-white/[0.04] py-2">
                          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                            {tTable("COLUMNS.USER")}
                          </span>
                          <span className="truncate text-right text-xs text-foreground/80">
                            {activeTrade.user.robloxDisplayName}
                            <span className="ms-1 text-foreground/50">
                              @{activeTrade.user.robloxUsername}
                            </span>
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-3 border-b border-white/[0.04] py-2">
                        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                          {tTable("COLUMNS.STATUS")}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            activeStatusColors.bg,
                            activeStatusColors.text,
                          )}
                        >
                          {tTable(`STATUSES.${activeTrade.status}`)}
                        </span>
                      </div>

                      {activeTrade.cancelReason ? (
                        <div className="flex items-center justify-between gap-3 border-b border-white/[0.04] py-2">
                          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                            {tTable("COLUMNS.REASON")}
                          </span>
                          <span className="truncate text-right text-xs text-foreground/80">
                            {t(
                              `CANCEL_REASONS.${activeTrade.cancelReason satisfies TradeCancelReason}.TITLE`,
                            )}
                          </span>
                        </div>
                      ) : null}

                      <div className="flex items-center justify-between gap-3 border-b border-white/[0.04] py-2">
                        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                          {tTable("COLUMNS.UPDATED")}
                        </span>
                        <span className="text-xs text-foreground/80 tabular-nums">
                          {formatDate(
                            activeTrade.updatedAt ?? activeTrade.createdAt,
                          )}
                        </span>
                      </div>

                      {activeTrade.createdAt ? (
                        <div className="flex items-center justify-between gap-3 border-b border-white/[0.04] py-2">
                          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                            Created
                          </span>
                          <span className="text-xs text-foreground/80 tabular-nums">
                            {formatDate(activeTrade.createdAt)}
                          </span>
                        </div>
                      ) : null}

                      <div className="flex items-center justify-between gap-3 border-b border-white/[0.04] py-2">
                        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                          {tTable("COLUMNS.USER_ITEMS_VALUE")}
                        </span>
                        <span className="font-mono text-xs text-foreground/80 tabular-nums">
                          {activeUserItemsValue ?? tTable("EMPTY_VALUE")}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 border-b border-white/[0.04] py-2">
                        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                          {tTable("COLUMNS.APP_ITEMS_VALUE")}
                        </span>
                        <span className="font-mono text-xs text-foreground/80 tabular-nums">
                          {activeAppItemsValue ?? tTable("EMPTY_VALUE")}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 border-b border-white/[0.04] py-2">
                        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                          {tTable("COLUMNS.BOT_TRADES")}
                        </span>
                        <span className="text-xs text-foreground/80 tabular-nums">
                          {activeTrade.botTrades.length}
                        </span>
                      </div>
                    </div>

                    <BotTradeDetails botTrades={activeTrade.botTrades} />
                  </Modal.Body>
                </>
              ) : null}
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </>
  );
}
