import { MM2_LOBBY_MAX_PLAYERS } from "@bloxswaps/common";
import { type Bot, BotTradeStatus, TradeRole } from "@bloxswaps/database";
import type { BotLobbyResponseDto, BotTradeResponseDto } from "@bloxswaps/dto";
import { Button, cn, Tooltip } from "@heroui/react";
import {
  CaretDownIcon,
  CheckCircleIcon,
  LinkSimpleIcon,
  UsersIcon,
  XCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useBotLobbyStore } from "@web/src/stores/botLobby";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatNumber } from "../shared";
import { ItemSection } from "../TradeItems";
import { AddBotWarningPopover } from "./AddBotWarningPopover";
import { BotTradeCancelPopover } from "./BotTradeCancelPopover";
import type { DecoratedLeg, LegActionProps } from "./types";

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

function lobbyCountClassName(
  count: BotLobbyResponseDto["playerCount"] | undefined,
  isFull: boolean,
) {
  if (count === undefined) return "text-white/30";
  if (isFull) return "text-warning";
  return "text-white/90";
}

export function LobbyCountChip({ botId }: { botId: Bot["id"] }) {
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
      <span className={lobbyCountClassName(count, isFull)}>
        {count ?? "—"}/{MM2_LOBBY_MAX_PLAYERS}
      </span>
    </span>
  );
}

export function BotTradeRow({
  row,
  depositPending,
  cancellingLegId,
  isCancelling,
  onCancelLeg,
  predictedCooldownSeconds,
  isPredictingCooldown,
  noItemsText,
}: { row: DecoratedLeg } & LegActionProps) {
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
                  isDisabled={isCancelling && !isCancelPending}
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
