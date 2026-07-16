import { isDepositLeg, MM2_LOBBY_MAX_PLAYERS } from "@bloxswaps/common";
import { type Bot, BotTradeStatus, TradeRole } from "@bloxswaps/database";
import type { BotTradeResponseDto } from "@bloxswaps/dto";
import {
  Button,
  Checkbox,
  cn,
  Label,
  Modal,
  Popover,
  Tabs,
  Tooltip,
  toast,
} from "@heroui/react";
import {
  CaretDownIcon,
  CheckCircleIcon,
  CopyIcon,
  LinkSimpleIcon,
  ShieldWarningIcon,
  UserPlusIcon,
  UsersIcon,
  WarningCircleIcon,
  XCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useNextCancellationCooldownQuery } from "@web/src/hooks/trade/useNextCancellationCooldownQuery";
import {
  useCancelBotTrade,
  useCancelTrade,
} from "@web/src/hooks/trade/useTrade";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { isConflict } from "@web/src/lib/api/instance";
import { useBotLobbyStore } from "@web/src/stores/botLobby";
import { usePreferencesStore } from "@web/src/stores/preferences";
import { useProductsStore } from "@web/src/stores/products";
import { useTradeStore } from "@web/src/stores/trade";
import { useTranslations } from "next-intl";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { formatNumber } from "./shared";
import { ItemSection, type TradeItemWithMeta } from "./TradeItems";

interface IStartTradeModal {
  isDrawerOpened: boolean;
  onClose: () => void;
  onCancelCooldownResolved?: (cooldownExpiresAt: Date | null) => void;
}

type DecoratedLeg = BotTradeResponseDto & {
  joinUrl: string | null;
  addUrl: string;
  giveItems: TradeItemWithMeta[];
  receiveItems: TradeItemWithMeta[];
  giveValue: number;
  receiveValue: number;
  // The value this leg moves for the user: deposit legs give, withdraw legs receive.
  legValue: number;
  itemCount: number;
  isDeposit: boolean;
};

/* ─── Sorting ─── */

type SortKey = "bot" | "value" | "items" | "players";
type SortDir = "asc" | "desc";

const SORT_DEFAULTS: Record<SortKey, SortDir> = {
  bot: "asc",
  value: "desc",
  items: "desc",
  players: "desc",
};

function SortIndicator({ active, dir }: { active: boolean; dir: SortDir }) {
  return (
    <svg
      aria-hidden="true"
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      className={cn(
        "transition-opacity",
        active ? "text-white opacity-100" : "text-white/30 opacity-60",
      )}
    >
      <path
        d="M3 4l2-2 2 2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={!active || dir === "asc" ? 1 : 0.25}
      />
      <path
        d="M3 6l2 2 2-2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={!active || dir === "desc" ? 1 : 0.25}
      />
    </svg>
  );
}

/* ─── Row pieces ─── */

function LegStatusIndicator({
  status,
}: {
  status: BotTradeResponseDto["status"];
}) {
  if (status === BotTradeStatus.COMPLETED) {
    return (
      <CheckCircleIcon className="text-emerald-400" size={15} weight="fill" />
    );
  }
  if (status === BotTradeStatus.CANCELLED) {
    return <XCircleIcon className="text-accent" size={15} weight="fill" />;
  }
  return (
    <span className="relative flex size-1.5">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent/60 motion-reduce:animate-none" />
      <span className="relative inline-flex size-1.5 rounded-full bg-accent" />
    </span>
  );
}

function LobbyCountChip({ botId }: { botId: Bot["id"] }) {
  const t = useTranslations();
  const count = useBotLobbyStore((state) => state.counts[botId]);
  const isFull = count !== undefined && count >= MM2_LOBBY_MAX_PLAYERS;

  return (
    <span
      aria-label={
        count !== undefined
          ? t("PAGES.TRADE.JOIN_TRADE_LOBBY.PLAYERS_IN_LOBBY", {
              count,
              max: MM2_LOBBY_MAX_PLAYERS,
            })
          : undefined
      }
      className="inline-flex items-center gap-1 rounded-md bg-surface-secondary px-1.5 py-0.5 text-[10px] font-semibold tabular-nums"
      role="img"
    >
      <UsersIcon className="shrink-0 text-white/40" size={11} weight="fill" />
      <span
        className={cn(
          isFull
            ? "text-warning"
            : count === undefined
              ? "text-white/30"
              : "text-white/90",
        )}
      >
        {count ?? "—"}/{MM2_LOBBY_MAX_PLAYERS}
      </span>
    </span>
  );
}

/* ─── Per-leg cancel popover ─── */

function BotTradeCancelPopover({
  isDeposit,
  isPending,
  isDisabled,
  onConfirm,
  predictedCooldownSeconds,
  isPredictingCooldown,
}: {
  isDeposit: DecoratedLeg["isDeposit"];
  isPending: boolean;
  isDisabled: boolean;
  onConfirm: () => void;
  predictedCooldownSeconds: number | null;
  isPredictingCooldown: boolean;
}) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const namespace = isDeposit ? "CANCEL_DEPOSIT" : "CANCEL_LEG";
  const cooldownText = isPredictingCooldown
    ? "..."
    : predictedCooldownSeconds != null
      ? `${predictedCooldownSeconds}s`
      : "?";

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        aria-label={t(`PAGES.TRADE.JOIN_TRADE_LOBBY.${namespace}.TITLE`)}
        className="h-7 w-7 min-w-0 rounded-lg bg-transparent p-0 text-white/40 transition-colors hover:bg-white/5 hover:text-white/80"
        isDisabled={isDisabled}
        isPending={isPending}
        variant="ghost"
      >
        <XIcon size={13} weight="bold" />
      </Button>
      <Popover.Content className="w-[280px] overflow-hidden rounded-xl border border-white/[0.06] bg-overlay shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)]">
        <Popover.Dialog className="flex flex-col p-0">
          <div className="flex items-center gap-2 px-3.5 py-2.5">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-danger/15 text-danger">
              <WarningCircleIcon size={12} weight="fill" />
            </div>
            <p className="text-xs font-semibold text-foreground">
              {t(`PAGES.TRADE.JOIN_TRADE_LOBBY.${namespace}.TITLE`)}
            </p>
          </div>
          <div className="h-px bg-white/[0.05]" />
          <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
            <p className="text-[11px] leading-snug text-foreground/55">
              {t(`PAGES.TRADE.JOIN_TRADE_LOBBY.${namespace}.DESCRIPTION`)}
            </p>
            {isDeposit && (
              <p className="text-[10px] leading-snug text-foreground/40">
                {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.COOLDOWN_PREFIX")}{" "}
                <span className="font-semibold text-amber-300">
                  {cooldownText}
                </span>{" "}
                {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.COOLDOWN_SUFFIX")}
              </p>
            )}
          </div>
          <div className="h-px bg-white/[0.05]" />
          <div className="flex items-center justify-end gap-1 px-2.5 py-2">
            <Button
              className="h-7 rounded-lg bg-transparent px-2.5 text-[11px] text-foreground/55 hover:bg-white/[0.04] hover:text-foreground"
              variant="ghost"
              onPress={() => setIsOpen(false)}
            >
              {t("COMMON.CANCEL")}
            </Button>
            <Button
              className="h-7 rounded-lg bg-danger px-3 text-[11px] font-semibold text-white"
              isPending={isPending}
              variant="danger"
              onPress={() => {
                onConfirm();
                setIsOpen(false);
              }}
            >
              {t("COMMON.CONFIRM")}
            </Button>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

/* ─── Cancel Trade Popover ─── */

const CancelTradePopOver = function CancelTradePopOver({
  onCancelTrade,
  isCancelTradeLoading,
  predictedCooldownSeconds,
  isPredictingCooldown,
}: {
  onCancelTrade: () => void;
  isCancelTradeLoading: boolean;
  predictedCooldownSeconds: number | null;
  isPredictingCooldown: boolean;
}) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const cooldownText = isPredictingCooldown
    ? "..."
    : predictedCooldownSeconds != null
      ? `${predictedCooldownSeconds}s`
      : "?";

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        className="h-10 rounded-[12px] border border-white/8 bg-white/4 px-4 text-xs font-semibold text-white/60 transition-colors hover:bg-white/6"
        isPending={isCancelTradeLoading}
        variant="ghost"
      >
        {t("COMMON.CANCEL_TRADE")}
      </Button>
      <Popover.Content className="w-[280px] overflow-hidden rounded-xl border border-white/[0.06] bg-overlay shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)]">
        <Popover.Dialog className="flex flex-col p-0">
          <div className="flex items-center gap-2 px-3.5 py-2.5">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent/15 text-accent">
              <WarningCircleIcon size={12} weight="fill" />
            </div>
            <p className="text-xs font-semibold text-foreground">
              {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.TITLE")}
            </p>
          </div>
          <div className="h-px bg-white/[0.05]" />
          <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
            <p className="text-[11px] leading-snug text-foreground/55">
              {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.DESCRIPTION")}
            </p>
            <p className="text-[10px] leading-snug text-foreground/40">
              {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.COOLDOWN_PREFIX")}{" "}
              <span className="font-semibold text-amber-300">
                {cooldownText}
              </span>{" "}
              {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.COOLDOWN_SUFFIX")}
            </p>
          </div>
          <div className="h-px bg-white/[0.05]" />
          <div className="flex items-center justify-end gap-1 px-2.5 py-2">
            <Button
              className="h-7 rounded-lg bg-transparent px-2.5 text-[11px] text-foreground/55 hover:bg-white/[0.04] hover:text-foreground"
              variant="ghost"
              onPress={() => setIsOpen(false)}
            >
              {t("COMMON.CANCEL")}
            </Button>
            <Button
              className="h-7 rounded-lg bg-accent px-3 text-[11px] font-semibold text-white"
              isPending={isCancelTradeLoading}
              variant="primary"
              onPress={() => {
                onCancelTrade();
                setIsOpen(false);
              }}
            >
              {t("COMMON.CONFIRM")}
            </Button>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
};

/* ─── Add Bot Warning Popover ─── */

const AddBotWarningPopover = function AddBotWarningPopover({
  onConfirm,
  isDisabled,
  botName,
}: {
  onConfirm: () => void;
  isDisabled: boolean;
  botName?: string;
}) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const hideAddBotWarning = usePreferencesStore((s) => s.hideAddBotWarning);
  const setHideAddBotWarning = usePreferencesStore(
    (s) => s.setHideAddBotWarning,
  );

  const handleConfirm = useCallback(() => {
    if (dontShowAgain) {
      setHideAddBotWarning(true);
    }
    setIsOpen(false);
    onConfirm();
  }, [dontShowAgain, onConfirm, setHideAddBotWarning]);

  const buttonClassName = cn(
    "h-8 rounded-lg px-3 text-[11px] font-semibold transition-colors",
    !isDisabled
      ? "bg-white/6 border border-white/8 text-white/70 hover:bg-white/10"
      : "bg-white/2 border border-white/6 text-white/20 cursor-not-allowed",
  );

  const addBotLabel = t("PAGES.TRADE.JOIN_TRADE_LOBBY.ADD_BOT");
  const buttonContent = (
    <span className="flex items-center gap-1.5">
      <UserPlusIcon size={14} />
      <span>{addBotLabel}</span>
    </span>
  );

  if (hideAddBotWarning) {
    return (
      <Button
        aria-label={addBotLabel}
        className={buttonClassName}
        isDisabled={isDisabled}
        onPress={onConfirm}
      >
        {buttonContent}
      </Button>
    );
  }

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        aria-label={addBotLabel}
        className={buttonClassName}
        isDisabled={isDisabled}
      >
        {buttonContent}
      </Button>
      <Popover.Content
        className="max-w-[300px] rounded-[14px] border border-white/8 bg-overlay px-4 py-3"
        placement="top"
      >
        <Popover.Dialog className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0">
              <ShieldWarningIcon
                className="text-amber-500"
                size={16}
                weight="fill"
              />
            </div>
            <p className="text-white/90 text-sm font-semibold">
              {t("PAGES.TRADE.ADD_BOT_WARNING.TITLE")}
            </p>
          </div>

          <p className="text-white/40 text-xs leading-relaxed">
            {t("PAGES.TRADE.ADD_BOT_WARNING.DESCRIPTION")}
          </p>

          {botName && (
            <div className="rounded-lg border border-amber-500/15 bg-amber-500/5 p-2.5">
              <div className="flex items-center gap-1.5">
                <WarningCircleIcon
                  className="text-amber-500/70 shrink-0"
                  size={14}
                  weight="fill"
                />
                <p className="text-white/70 text-[11px] leading-snug">
                  {t("PAGES.TRADE.ADD_BOT_WARNING.VERIFY_BOT")}{" "}
                  <span className="text-amber-400 font-bold">{botName}</span>
                </p>
              </div>
            </div>
          )}

          <Checkbox
            isSelected={dontShowAgain}
            onChange={(isSelected) => {
              if (typeof isSelected === "boolean") {
                setDontShowAgain(isSelected);
              }
            }}
            className="m-0 flex w-full flex-row-reverse items-center justify-between gap-3 rounded-md px-1 py-0.5 transition-colors hover:bg-white/3"
          >
            <Checkbox.Control
              className={cn(
                "size-3.5 shrink-0 rounded border border-white/15 transition-colors",
                dontShowAgain
                  ? "border-transparent bg-linear-to-r from-[#D31027] to-accent"
                  : "bg-transparent",
              )}
            >
              <Checkbox.Indicator className="text-white" />
            </Checkbox.Control>
            <Checkbox.Content className="flex min-w-0 flex-1 items-center">
              <Label
                className={cn(
                  "text-[11px] transition-colors",
                  dontShowAgain ? "text-white/60" : "text-white/30",
                )}
              >
                {t("PAGES.TRADE.ADD_BOT_WARNING.NEVER_SHOW_AGAIN")}
              </Label>
            </Checkbox.Content>
          </Checkbox>

          <div className="flex justify-end gap-2 mt-0.5">
            <Button
              className="h-10 rounded-[12px] border border-white/8 bg-white/4 px-4 text-xs text-white/50"
              variant="ghost"
              onPress={() => setIsOpen(false)}
            >
              {t("COMMON.CANCEL")}
            </Button>
            <Button
              className="h-10 rounded-[12px] bg-btn-grad px-4 text-xs font-semibold text-white"
              variant="primary"
              onPress={handleConfirm}
            >
              {t("COMMON.CONFIRM")}
            </Button>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
};

/* ─── Leg row ─── */

function BotTradeRow({
  row,
  depositPending,
  cancellingLegId,
  onCancelLeg,
  predictedCooldownSeconds,
  isPredictingCooldown,
  noItemsText,
}: {
  row: DecoratedLeg;
  depositPending: boolean;
  cancellingLegId: BotTradeResponseDto["id"] | null;
  onCancelLeg: (botTradeId: BotTradeResponseDto["id"]) => void;
  predictedCooldownSeconds: number | null;
  isPredictingCooldown: boolean;
  noItemsText: string;
}) {
  const t = useTranslations();
  const [isExpanded, setIsExpanded] = useState(false);

  const isInProgress = row.status === BotTradeStatus.IN_PROGRESS;
  const isJoinDisabled =
    !row.joinUrl || !isInProgress || (!row.isDeposit && depositPending);
  const isCancelPending = cancellingLegId === row.id;
  const totalGive = row.giveItems.reduce((acc, item) => acc + item.quantity, 0);
  const totalReceive = row.receiveItems.reduce(
    (acc, item) => acc + item.quantity,
    0,
  );
  const cantCancelLabel = t("PAGES.TRADE.JOIN_TRADE_LOBBY.CANT_CANCEL_IN_GAME");

  return (
    <div>
      <div className="flex items-center gap-2 px-3 py-2.5 transition-colors duration-200 hover:bg-surface">
        <RobloxAvatar
          alt={row.bot.name}
          className="h-8 w-8 shrink-0"
          src={row.bot.image || ""}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-white/90">
            {row.bot.name}
          </p>
          <div className="mt-0.5 flex items-center gap-2 sm:hidden">
            <span className="flex items-center gap-1 text-[11px] tabular-nums text-white/60">
              <CoinIcon />
              {formatNumber(row.legValue)}
            </span>
            <LobbyCountChip botId={row.bot.id} />
          </div>
        </div>

        <span className="hidden w-[4.5rem] items-center justify-end gap-1 text-xs tabular-nums text-white/80 sm:flex">
          <CoinIcon />
          {formatNumber(row.legValue)}
        </span>
        <span className="hidden w-10 shrink-0 text-end text-xs tabular-nums text-white/50 sm:block">
          {row.itemCount}
        </span>
        <span className="hidden w-14 shrink-0 justify-center sm:flex">
          <LobbyCountChip botId={row.bot.id} />
        </span>

        <div className="flex w-[7.25rem] shrink-0 items-center justify-end gap-1.5 sm:w-40">
          <span className="flex w-4 shrink-0 justify-center">
            <LegStatusIndicator status={row.status} />
          </span>
          <Button
            aria-label={t("PAGES.TRADE.JOIN_TRADE_LOBBY.JOIN_LOBBY")}
            className={cn(
              "h-7 min-w-0 rounded-lg bg-btn-grad px-2 text-[11px] font-semibold text-white sm:flex-1",
              isJoinDisabled && "opacity-50",
            )}
            isDisabled={isJoinDisabled}
            onPress={() => {
              if (row.joinUrl) window.open(row.joinUrl, "_blank");
            }}
          >
            <LinkSimpleIcon className="sm:hidden" size={13} />
            <span className="hidden truncate sm:block">
              {t("PAGES.TRADE.JOIN_TRADE_LOBBY.JOIN_LOBBY")}
            </span>
          </Button>
          <span className="flex w-7 shrink-0 justify-center">
            {isInProgress &&
              (row.joined ? (
                <Tooltip delay={0}>
                  <Tooltip.Trigger aria-label={cantCancelLabel}>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-white/20">
                      <XIcon size={13} weight="bold" />
                    </span>
                  </Tooltip.Trigger>
                  <Tooltip.Content>
                    <p>{cantCancelLabel}</p>
                  </Tooltip.Content>
                </Tooltip>
              ) : (
                <BotTradeCancelPopover
                  isDeposit={row.isDeposit}
                  isDisabled={cancellingLegId !== null && !isCancelPending}
                  isPending={isCancelPending}
                  isPredictingCooldown={isPredictingCooldown}
                  predictedCooldownSeconds={predictedCooldownSeconds}
                  onConfirm={() => onCancelLeg(row.id)}
                />
              ))}
          </span>
          <Button
            aria-expanded={isExpanded}
            aria-label={t("PAGES.TRADE.JOIN_TRADE_LOBBY.VIEW_ITEMS")}
            className="h-7 w-7 min-w-0 rounded-lg bg-transparent p-0 text-white/40 transition-colors hover:bg-white/5 hover:text-white/80"
            variant="ghost"
            onPress={() => setIsExpanded((expanded) => !expanded)}
          >
            <CaretDownIcon
              className={cn(
                "transition-transform duration-200 motion-reduce:transition-none",
                isExpanded && "rotate-180",
              )}
              size={13}
              weight="bold"
            />
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
          isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        {/* inert removes the collapsed content from keyboard navigation — zero height only hides it visually */}
        <div className="min-h-0 overflow-hidden" inert={!isExpanded}>
          <div className="space-y-3 px-3 pb-3">
            <ItemSection
              items={row.giveItems}
              label={t("PAGES.TRADE.JOIN_TRADE_LOBBY.YOU_PROVIDE")}
              count={totalGive}
              totalValue={row.giveValue}
              tradeRole={TradeRole.USER}
              emptyLabel={noItemsText}
            />
            <ItemSection
              items={row.receiveItems}
              label={t("PAGES.TRADE.JOIN_TRADE_LOBBY.YOU_RECEIVE")}
              count={totalReceive}
              totalValue={row.receiveValue}
              tradeRole={TradeRole.APP}
              emptyLabel={noItemsText}
            />
            <div className="flex justify-end">
              <AddBotWarningPopover
                botName={row.bot.name}
                isDisabled={!isInProgress || !row.addUrl}
                onConfirm={() => {
                  if (row.addUrl) window.open(row.addUrl, "_blank");
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Leg list ─── */

function BotTradeList({
  rows,
  sortable,
  depositPending,
  cancellingLegId,
  onCancelLeg,
  predictedCooldownSeconds,
  isPredictingCooldown,
  noItemsText,
}: {
  rows: DecoratedLeg[];
  sortable: boolean;
  depositPending: boolean;
  cancellingLegId: BotTradeResponseDto["id"] | null;
  onCancelLeg: (botTradeId: BotTradeResponseDto["id"]) => void;
  predictedCooldownSeconds: number | null;
  isPredictingCooldown: boolean;
  noItemsText: string;
}) {
  const t = useTranslations();
  const counts = useBotLobbyStore((state) => state.counts);
  // null keeps the default executionOrder order until a column is clicked.
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const handleSortClick = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir(SORT_DEFAULTS[key]);
    }
  };

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const numeric = (row: DecoratedLeg) =>
      sortKey === "value"
        ? row.legValue
        : sortKey === "items"
          ? row.itemCount
          : (counts[row.bot.id] ?? -1);
    const factor = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) =>
      sortKey === "bot"
        ? factor * a.bot.name.localeCompare(b.bot.name)
        : factor * (numeric(a) - numeric(b)),
    );
  }, [rows, sortKey, sortDir, counts]);

  const headerButton = (key: SortKey, label: string) => (
    <button
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 text-[10px] font-semibold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        sortKey === key ? "text-white" : "text-white/40 hover:text-white/70",
      )}
      type="button"
      onClick={() => handleSortClick(key)}
    >
      {label}
      <SortIndicator active={sortKey === key} dir={sortDir} />
    </button>
  );

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      {sortable && (
        <div className="hidden items-center gap-2 border-b border-border px-3 py-2 sm:flex">
          <div className="flex-1 ps-10">
            {headerButton("bot", t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.BOT"))}
          </div>
          <div className="flex w-[4.5rem] shrink-0 justify-end">
            {headerButton(
              "value",
              t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.VALUE"),
            )}
          </div>
          <div className="flex w-10 shrink-0 justify-end">
            {headerButton(
              "items",
              t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.ITEMS"),
            )}
          </div>
          <div className="flex w-14 shrink-0 justify-center">
            {headerButton(
              "players",
              t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.PLAYERS"),
            )}
          </div>
          <div className="w-40 shrink-0" />
        </div>
      )}
      <div className="divide-y divide-separator/60">
        {sortedRows.map((row) => (
          <BotTradeRow
            key={row.id}
            cancellingLegId={cancellingLegId}
            depositPending={depositPending}
            isPredictingCooldown={isPredictingCooldown}
            noItemsText={noItemsText}
            predictedCooldownSeconds={predictedCooldownSeconds}
            row={row}
            onCancelLeg={onCancelLeg}
          />
        ))}
      </div>
    </div>
  );
}

/* ─── Main Modal ─── */

const JoinTradeLobbyModal = function JoinTradeLobbyModal({
  isDrawerOpened,
  onClose,
  onCancelCooldownResolved,
}: IStartTradeModal) {
  const t = useTranslations();
  const activeTrade = useTradeStore((state) => state.activeTrade);
  const clearActiveTrade = useTradeStore((state) => state.clearActiveTrade);
  const isTradeActive = Boolean(activeTrade);
  const isModalOpen = isTradeActive || isDrawerOpened;
  const isMobile = useIsMobile();
  const { allItems } = useProductsStore();
  const { data: nextCooldown, isPending: isPredictingCooldown } =
    useNextCancellationCooldownQuery();
  const predictedCooldownSeconds = nextCooldown?.cooldownSeconds ?? null;

  const handleClose = useCallback(() => {
    if (!isTradeActive) {
      onClose();
    }
  }, [isTradeActive, onClose]);

  useEffect(() => {
    if (!isTradeActive && isDrawerOpened) {
      onClose();
    }
  }, [isTradeActive, isDrawerOpened, onClose]);

  const { mutate: cancelTrade, isPending: isCancelTradeLoading } =
    useCancelTrade(
      ({ cooldownExpiresAt }) => {
        handleClose();
        clearActiveTrade();
        onCancelCooldownResolved?.(
          cooldownExpiresAt ? new Date(cooldownExpiresAt) : null,
        );
      },
      (error) => {
        console.log("cancel trade error", error);
        if (isConflict(error)) {
          toast.danger(t("PAGES.TRADE.CANCEL.ERROR.JOINED.TITLE"), {
            description: t("PAGES.TRADE.CANCEL.ERROR.JOINED.DESCRIPTION"),
          });
          return;
        }
        toast.danger(t("PAGES.TRADE.CANCEL.ERROR.TITLE"), {
          description: t("PAGES.TRADE.CANCEL.ERROR.GENERIC.DESCRIPTION"),
        });
      },
    );

  const handleCancelTrade = useCallback(() => {
    cancelTrade();
  }, [cancelTrade]);

  /* ─── Per-leg cancel ─── */

  const [cancellingLegId, setCancellingLegId] = useState<
    BotTradeResponseDto["id"] | null
  >(null);

  const { mutate: cancelBotTrade } = useCancelBotTrade(
    ({ cooldownExpiresAt }) => {
      setCancellingLegId(null);
      // Non-null means this cancel ended the whole trade. The refreshed trade
      // arrives over SSE, so the store is never hand-patched here.
      onCancelCooldownResolved?.(
        cooldownExpiresAt ? new Date(cooldownExpiresAt) : null,
      );
    },
    (error) => {
      setCancellingLegId(null);
      if (isConflict(error)) {
        toast.danger(t("PAGES.TRADE.CANCEL.ERROR.TITLE"), {
          description: t("PAGES.TRADE.CANCEL.ERROR.LEG.DESCRIPTION"),
        });
        return;
      }
      toast.danger(t("PAGES.TRADE.CANCEL.ERROR.TITLE"), {
        description: t("PAGES.TRADE.CANCEL.ERROR.GENERIC.DESCRIPTION"),
      });
    },
  );

  const handleCancelLeg = useCallback(
    (botTradeId: BotTradeResponseDto["id"]) => {
      // One destructive request at a time — rapid clicks on other rows must not stack cancels.
      if (cancellingLegId !== null) return;
      setCancellingLegId(botTradeId);
      cancelBotTrade(botTradeId);
    },
    [cancelBotTrade, cancellingLegId],
  );

  /* ─── Data processing ─── */

  const noItemsText = t("PAGES.TRADE.VIEW_TRADE.NO_ITEMS_SELECTED");

  const steps = useMemo(
    () =>
      [...(activeTrade?.botTrades ?? [])].sort(
        (a, b) => a.executionOrder - b.executionOrder,
      ),
    [activeTrade],
  );

  const getItemDetails = useCallback(
    (itemDetailsId: string) => allItems.find((i) => i.id === itemDetailsId),
    [allItems],
  );

  const getProfileUrl = useCallback(
    (botId: string) =>
      isMobile
        ? `roblox://navigation/profile_card?userId=${botId}`
        : `https://www.roblox.com/users/${botId}/profile`,
    [isMobile],
  );

  const getJoinUrl = useCallback(
    (linkCode?: string | null) => {
      if (!linkCode) return null;
      return isMobile
        ? `roblox://experiences/start?placeId=142823291&linkCode=${linkCode}`
        : `https://www.roblox.com/games/142823291/Murder-Mystery-2?privateServerLinkCode=${linkCode}#!/game-instances`;
    },
    [isMobile],
  );

  const rows: DecoratedLeg[] = useMemo(
    () =>
      steps.map((step) => {
        const joinUrl = getJoinUrl(step.bot.linkCode ?? undefined);
        const addUrl = getProfileUrl(step.bot.id);

        const itemsWithDetails: TradeItemWithMeta[] = step.items.map((item) => {
          const details = getItemDetails(item.itemDetailsId);
          const quantityRaw = Number(item.quantity ?? 1);
          const quantity =
            Number.isNaN(quantityRaw) || quantityRaw <= 0 ? 1 : quantityRaw;

          return {
            ...item,
            quantity,
            displayName: details?.displayName || "Unknown Item",
            image: details?.image ?? "",
            rarity: details?.rarity ?? "COMMON",
            chroma: details?.chroma ?? false,
          };
        });

        const giveItems = itemsWithDetails
          .filter((item) => item.tradeRole === TradeRole.USER)
          .sort((a, b) => Number(b.price.buyPrice) - Number(a.price.buyPrice));
        const receiveItems = itemsWithDetails
          .filter((item) => item.tradeRole === TradeRole.APP)
          .sort(
            (a, b) => Number(b.price.sellPrice) - Number(a.price.sellPrice),
          );

        const giveValue = giveItems.reduce(
          (acc, item) => acc + Number(item.price.buyPrice) * item.quantity,
          0,
        );
        const receiveValue = receiveItems.reduce(
          (acc, item) => acc + Number(item.price.sellPrice) * item.quantity,
          0,
        );

        const isDeposit = isDepositLeg(step);

        return {
          ...step,
          joinUrl,
          addUrl,
          giveItems,
          receiveItems,
          giveValue,
          receiveValue,
          legValue: isDeposit ? giveValue : receiveValue,
          itemCount: itemsWithDetails.reduce(
            (acc, item) => acc + item.quantity,
            0,
          ),
          isDeposit,
        };
      }),
    [getItemDetails, getJoinUrl, getProfileUrl, steps],
  );

  const depositRow = rows.find((row) => row.isDeposit);
  const withdrawRows = rows.filter((row) => !row.isDeposit);
  const depositPending =
    !!depositRow && depositRow.status !== BotTradeStatus.COMPLETED;

  const listProps = {
    depositPending,
    cancellingLegId,
    onCancelLeg: handleCancelLeg,
    predictedCooldownSeconds,
    isPredictingCooldown,
    noItemsText,
  };

  return (
    <Modal>
      <Modal.Backdrop
        isDismissable={false}
        isOpen={isModalOpen}
        variant="opaque"
        onOpenChange={(open) => {
          if (!open) handleClose();
        }}
      >
        <Modal.Container size="md">
          <Modal.Dialog className="sm:max-w-[600px]">
            <Modal.Header className="flex-row items-start justify-between gap-3">
              <div>
                <Modal.Heading>
                  {t("PAGES.TRADE.JOIN_TRADE_LOBBY.TITLE")}
                </Modal.Heading>
                <p className="text-white/30 text-xs mt-0.5">
                  {t("PAGES.TRADE.JOIN_TRADE_LOBBY.DESCRIPTION")}
                </p>
              </div>
              {/* Trade ID chip */}
              {activeTrade?.id && (
                <button
                  className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] border border-white/6 bg-white/4 px-2 py-1 transition-colors hover:bg-white/6"
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(activeTrade.id);
                    toast.success("Copied!");
                  }}
                >
                  <span className="text-[10px] font-mono text-white/40 max-w-20 truncate">
                    {activeTrade.id}
                  </span>
                  <CopyIcon className="text-white/25" size={11} />
                </button>
              )}
            </Modal.Header>

            <Modal.Body>
              {rows.length === 0 ? (
                <p className="text-white/25 text-xs text-center py-8">
                  {t("PAGES.TRADE.JOIN_TRADE_LOBBY.NO_BOT_TRADES")}
                </p>
              ) : depositRow && withdrawRows.length > 0 ? (
                <Tabs
                  className="w-full"
                  defaultSelectedKey={depositPending ? "deposit" : "withdraw"}
                >
                  <Tabs.ListContainer>
                    <Tabs.List
                      aria-label={t("PAGES.TRADE.JOIN_TRADE_LOBBY.TITLE")}
                    >
                      <Tabs.Tab id="deposit">
                        {t("PAGES.TRADE.JOIN_TRADE_LOBBY.DEPOSIT_TAB")}
                        <Tabs.Indicator />
                      </Tabs.Tab>
                      <Tabs.Tab id="withdraw">
                        {t("PAGES.TRADE.JOIN_TRADE_LOBBY.WITHDRAW_TAB")}
                        <span className="ms-1.5 rounded-md bg-surface-secondary px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white/70">
                          {withdrawRows.length}
                        </span>
                        <Tabs.Indicator />
                      </Tabs.Tab>
                    </Tabs.List>
                  </Tabs.ListContainer>
                  <Tabs.Panel className="pt-3" id="deposit">
                    <BotTradeList
                      rows={[depositRow]}
                      sortable={false}
                      {...listProps}
                    />
                  </Tabs.Panel>
                  <Tabs.Panel className="pt-3" id="withdraw">
                    {depositPending && (
                      <p className="mb-2 text-[11px] text-white/50">
                        {t("PAGES.TRADE.JOIN_TRADE_LOBBY.WAIT_FOR_DEPOSIT")}
                      </p>
                    )}
                    <BotTradeList
                      rows={withdrawRows}
                      sortable={withdrawRows.length > 1}
                      {...listProps}
                    />
                  </Tabs.Panel>
                </Tabs>
              ) : (
                <BotTradeList
                  rows={rows}
                  sortable={rows.length > 1}
                  {...listProps}
                />
              )}
            </Modal.Body>

            <Modal.Footer className="justify-start">
              <CancelTradePopOver
                isCancelTradeLoading={isCancelTradeLoading}
                isPredictingCooldown={isPredictingCooldown}
                onCancelTrade={handleCancelTrade}
                predictedCooldownSeconds={predictedCooldownSeconds}
              />
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};

export default memo(JoinTradeLobbyModal);
