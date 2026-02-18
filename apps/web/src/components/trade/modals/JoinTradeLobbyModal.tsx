import { BotTradeStatus } from "@bloxswaps/database";
import {
  addToast,
  Avatar,
  Button,
  cn,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@heroui/react";
import { ArrowRightIcon, CopyIcon, LinkSimpleIcon, UserPlusIcon } from "@phosphor-icons/react";
import ModalContainer from "@web/src/components/ui/modals/ModalContainer";
import {
  getCancellationCooldownRemainingFromHistory,
  getNextCancellationCooldownFromHistory,
} from "@web/src/hooks/trade/cancellationCooldown";
import { useCancelTrade } from "@web/src/hooks/trade/useTrade";
import { trades } from "@web/src/lib/api/trades";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useProductsStore } from "@web/src/stores/products";
import { useTradeStore } from "@web/src/stores/trade";
import { getItemCardStylings } from "@web/src/utils/itemStyles";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IoChevronDown, IoChevronUp } from "react-icons/io5";
import CoinIcon from "../../ui/icons/CoinIcon";
interface IStartTradeModal {
  isDrawerOpened: boolean;
  onOpenChange: () => void;
  onClose: () => void;
  onCancelCooldownResolved?: (seconds: number) => void;
}

type TradeRoleLiteral = "USER" | "APP";

interface TradeItemWithMeta {
  id: number | string;
  quantity: number;
  tradeRole: TradeRoleLiteral;
  displayName: string;
  image?: string | null;
  rarity?: string | null;
  chroma?: boolean | null;
  buyPrice: number;
  sellPrice: number;
}

type ItemStyleKey = Parameters<typeof getItemCardStylings>[0];

const ChooseLobby = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslations();
  const { activeTrade, currentStep } = useTradeStore();
  const isMobile = useIsMobile();
  const { allItems } = useProductsStore();

  const steps = useMemo(
    () => [...(activeTrade?.botTrades ?? [])].sort((a, b) => a.executionOrder - b.executionOrder),
    [activeTrade],
  );

  const current = currentStep?.executionOrder;
  const initialExpandedOrder = typeof current === "number" ? current : null;

  const [expandedOrder, setExpandedOrder] = useState<number | null>(() => initialExpandedOrder);
  const hasInitialised = useRef(false);

  useEffect(() => {
    hasInitialised.current = false;
    setExpandedOrder(initialExpandedOrder);
  }, [initialExpandedOrder]);

  useEffect(() => {
    if (typeof current === "number") {
      setExpandedOrder(current);
      hasInitialised.current = true;
      return;
    }

    if (current == null) {
      setExpandedOrder(null);
    }
  }, [current]);

  useEffect(() => {
    if (!hasInitialised.current && expandedOrder == null && steps.length > 0) {
      const nextVisibleStep =
        steps.find((step) => step.status === BotTradeStatus.IN_PROGRESS) ??
        steps.find((step) => step.status !== BotTradeStatus.COMPLETED) ??
        steps[0];

      setExpandedOrder(nextVisibleStep?.executionOrder ?? null);
      hasInitialised.current = true;
    }
  }, [expandedOrder, steps]);

  const getJoinUrl = useCallback(
    (linkCode?: string | null) => {
      if (!linkCode) return null;
      return isMobile
        ? `roblox://experiences/start?placeId=142823291&linkCode=${linkCode}`
        : `https://www.roblox.com/games/142823291/Murder-Mystery-2?privateServerLinkCode=${linkCode}#!/game-instances`;
    },
    [isMobile],
  );

  const getProfileUrl = useCallback(
    (botId: string) =>
      isMobile
        ? `roblox://navigation/profile_card?userId=${botId}`
        : `https://www.roblox.com/users/${botId}/profile`,
    [isMobile],
  );

  const getItemDetails = useCallback(
    (itemDetailsId: string) => {
      return allItems.find((i) => i.id === itemDetailsId);
    },
    [allItems],
  );

  const fallbackName = t("PAGES.TRADE.VIEW_TRADE.UNNAMED_ITEM");
  const noItemsText = t("PAGES.TRADE.VIEW_TRADE.NO_ITEMS_SELECTED");
  const qtyLabel = t("PAGES.TRADE.VIEW_TRADE.QTY");

  const decoratedSteps = useMemo(
    () =>
      steps.map((step) => {
        const joinUrl = getJoinUrl(step.bot.linkCode ?? undefined);
        const addUrl = getProfileUrl(step.bot.id);

        const itemsWithDetails: TradeItemWithMeta[] = step.items.map((item) => {
          const details = getItemDetails(item.itemDetailsId);
          const quantityRaw = Number(item.quantity ?? 1);
          const quantity = Number.isNaN(quantityRaw) || quantityRaw <= 0 ? 1 : quantityRaw;

          return {
            id: item.id,
            quantity,
            tradeRole: (item.tradeRole as TradeRoleLiteral) ?? "USER",
            displayName: details?.displayName || fallbackName,
            image: details?.image ?? null,
            rarity: details?.rarity ?? null,
            chroma: details?.chroma ?? null,
            buyPrice: Number(details?.currentPrices?.buyPrice ?? 0),
            sellPrice: Number(details?.currentPrices?.sellPrice ?? 0),
          };
        });

        const giveItems = itemsWithDetails
          .filter((item) => item.tradeRole === "USER")
          .sort((a, b) => b.buyPrice - a.buyPrice);
        const receiveItems = itemsWithDetails
          .filter((item) => item.tradeRole === "APP")
          .sort((a, b) => b.sellPrice - a.sellPrice);

        const giveValue = giveItems.reduce((acc, item) => acc + item.buyPrice * item.quantity, 0);
        const receiveValue = receiveItems.reduce(
          (acc, item) => acc + item.sellPrice * item.quantity,
          0,
        );

        return {
          ...step,
          joinUrl,
          addUrl,
          giveItems,
          receiveItems,
          giveValue,
          receiveValue,
        };
      }),
    [fallbackName, getItemDetails, getJoinUrl, getProfileUrl, steps],
  );

  return (
    <div className="flex w-full flex-col items-stretch gap-4 h-full">
      {decoratedSteps.map((step) => {
        const isExpanded = expandedOrder === step.executionOrder;
        const isActive = step.executionOrder === current;
        const isCompleted = step.status === BotTradeStatus.COMPLETED;
        const isFailed =
          step.status === BotTradeStatus.TIMED_OUT || step.status === BotTradeStatus.CANCELLED;
        const disabled = !isActive;
        const isJoinDisabled = disabled || !step.joinUrl;
        const isAddDisabled = disabled || !step.addUrl;
        const totalGiveCount = step.giveItems.reduce((acc, item) => acc + item.quantity, 0);
        const totalReceiveCount = step.receiveItems.reduce((acc, item) => acc + item.quantity, 0);

        return (
          <div
            key={`${step.executionOrder}-${step.bot.id}`}
            className={cn(
              "w-full rounded-xl border bg-[#161A26]/80 backdrop-blur-sm transition-colors",
              isActive
                ? "border-[#EA384D]/40 shadow-lg shadow-[#EA384D]/10"
                : isCompleted
                  ? "border-emerald-500/40"
                  : isFailed
                    ? "border-[#EA384D]/40"
                    : "border-[#323951]/40",
            )}
          >
            <button
              aria-expanded={isExpanded}
              className="flex w-full items-center gap-3 border-b border-[#323951]/40 px-4 py-3 text-left transition-colors hover:bg-[#1A1D26]/70"
              type="button"
              onClick={() =>
                setExpandedOrder((prev) =>
                  prev === step.executionOrder ? null : step.executionOrder,
                )
              }
            >
              <Avatar
                alt={step.bot.name}
                className="h-9 w-9 shrink-0 object-cover"
                src={step.bot.image || ""}
              />
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-semibold text-white">{step.bot.name}</span>
                <span className="text-xs text-white/60">Step {step.executionOrder}</span>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <span
                  className={cn(
                    "text-[11px] font-medium uppercase tracking-wide",
                    isActive
                      ? "text-[#EA384D]"
                      : isCompleted
                        ? "text-emerald-400"
                        : isFailed
                          ? "text-[#EA384D]"
                          : "text-white/50",
                  )}
                >
                  {isActive ? "ACTIVE" : formatTradeStatus(step.status)}
                </span>
                {isExpanded ? (
                  <IoChevronUp className="text-white/70" size={18} />
                ) : (
                  <IoChevronDown className="text-white/70" size={18} />
                )}
              </div>
            </button>

            <div
              className={cn("space-y-3 bg-[#0C0E15]/60 px-4 py-3", isExpanded ? "hidden" : "block")}
            >
              <TradeSummaryRow
                accentClass="text-emerald-500"
                badge={t("COMMON.ITEM", { count: totalGiveCount })}
                emptyLabel={noItemsText}
                items={step.giveItems}
                label={t("PAGES.TRADE.COMMON.YOU_PROVIDE").toUpperCase()}
                totalValue={step.giveValue}
              />
              <TradeSummaryRow
                accentClass="text-[#EA384D]"
                badge={t("COMMON.ITEM", { count: totalReceiveCount })}
                emptyLabel={noItemsText}
                items={step.receiveItems}
                label={t("PAGES.TRADE.COMMON.YOU_RECEIVE").toUpperCase()}
                totalValue={step.receiveValue}
              />
            </div>

            {isExpanded && (
              <div className="space-y-4 px-4 pb-4">
                <TradeDetailSection
                  emptyLabel={noItemsText}
                  items={step.giveItems}
                  qtyLabel={qtyLabel}
                  title={t("PAGES.TRADE.COMMON.YOU_PROVIDE").toUpperCase()}
                  type="give"
                  unnamedLabel={fallbackName}
                />
                <TradeDetailSection
                  emptyLabel={noItemsText}
                  items={step.receiveItems}
                  qtyLabel={qtyLabel}
                  title={t("PAGES.TRADE.COMMON.YOU_RECEIVE").toUpperCase()}
                  type="receive"
                  unnamedLabel={fallbackName}
                />
              </div>
            )}

            {!isJoinDisabled && (
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#323951]/40 px-4 py-3">
                <Button
                  aria-label="Join Private Lobby"
                  className={cn(
                    "bg-btn-grad",
                    "flex h-10 w-fit items-center justify-center gap-2 rounded-md px-[18px] font-semibold shadow",
                  )}
                  disabled={isJoinDisabled}
                  onPress={() => {
                    if (step.joinUrl) window.open(step.joinUrl, "_blank");
                    onClose();
                  }}
                >
                  <span className={cn("text-white", "flex items-center gap-2 text-[13px]")}>
                    <LinkSimpleIcon className="text-current" size={16} />
                    <span>Join Lobby</span>
                  </span>
                </Button>
                <Button
                  aria-label="Add Bot"
                  className={cn(
                    !isAddDisabled
                      ? "border border-white"
                      : "border border-zinc-500 cursor-not-allowed",
                    "flex h-10 w-fit items-center justify-center gap-2 rounded-md px-[18px] font-semibold shadow",
                  )}
                  disabled={isAddDisabled}
                  variant="bordered"
                  onPress={() => {
                    if (step.addUrl) window.open(step.addUrl, "_blank");
                    onClose();
                  }}
                >
                  <span
                    className={cn(
                      !isAddDisabled ? "text-white" : "text-white/70",
                      "flex items-center gap-2 text-[13px]",
                    )}
                  >
                    <UserPlusIcon className="text-current" size={16} />
                    <span>Add Bot</span>
                  </span>
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

interface TradeSummaryRowProps {
  label: string;
  items: TradeItemWithMeta[];
  badge: string;
  accentClass: string;
  totalValue: number;
  emptyLabel: string;
}

function TradeSummaryRow({
  label,
  items,
  badge,
  accentClass,
  totalValue,
  emptyLabel,
}: TradeSummaryRowProps) {
  const hasItems = items.length > 0;
  const previewLimit = 5;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center text-xs uppercase">
        <span className={cn("font-semibold", accentClass)}>{label}</span>
        <span className="ml-2 rounded-full bg-[#0C0E15]/70 px-1.5 py-0.5 text-[10px] text-white/60">
          {badge}
        </span>
        <div className="ml-auto flex items-center gap-1 text-[11px] text-white/60">
          <CoinIcon />
          <span>{formatNumber(totalValue)}</span>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
        {hasItems ? (
          <>
            {items.slice(0, previewLimit).map((item, idx) => (
              <LobbyItemPreview key={`${item.id}-${idx}`} item={item} />
            ))}
            {items.length > previewLimit && (
              <div className="flex min-w-[42px] items-center justify-center rounded-md bg-[#0C0E15]/80 text-xs font-medium text-white/60">
                +{items.length - previewLimit}
              </div>
            )}
          </>
        ) : (
          <div className="w-full py-1.5 text-xs italic text-white/50">{emptyLabel}</div>
        )}
      </div>
    </div>
  );
}

interface TradeDetailSectionProps {
  title: string;
  items: TradeItemWithMeta[];
  type: "give" | "receive";
  emptyLabel: string;
  qtyLabel: string;
  unnamedLabel: string;
}

function TradeDetailSection({
  title,
  items,
  type,
  emptyLabel,
  qtyLabel,
  unnamedLabel,
}: TradeDetailSectionProps) {
  const hasItems = items.length > 0;

  return (
    <div className="rounded-lg border border-[#323951]/40 bg-[#0C0E15]/80">
      <div className="flex items-center justify-between border-b border-[#323951]/40 px-3 py-2">
        <span
          className={cn(
            "text-xs font-semibold uppercase tracking-wider",
            type === "give" ? "text-emerald-500" : "text-[#EA384D]",
          )}
        >
          {title}
        </span>
      </div>
      <div className="space-y-2 p-2">
        {hasItems ? (
          items.map((item, idx) => (
            <TradeDetailRow
              key={`${item.id}-${idx}`}
              item={item}
              qtyLabel={qtyLabel}
              type={type}
              unnamedLabel={unnamedLabel}
            />
          ))
        ) : (
          <div className="py-3 text-center text-sm italic text-white/50">{emptyLabel}</div>
        )}
      </div>
    </div>
  );
}

interface TradeDetailRowProps {
  item: TradeItemWithMeta;
  type: "give" | "receive";
  qtyLabel: string;
  unnamedLabel: string;
}

function TradeDetailRow({ item, type, qtyLabel, unnamedLabel }: TradeDetailRowProps) {
  const rarityKey = (item.chroma ? "CHROMA" : (item.rarity ?? "COMMON")) as ItemStyleKey;
  const { typeColor } = getItemCardStylings(rarityKey);
  const rarityLabel = item.chroma ? "CHROMA" : item.rarity;
  const value = type === "give" ? item.buyPrice * item.quantity : item.sellPrice * item.quantity;

  return (
    <div className="flex items-center gap-3 rounded-lg border border-[#323951]/40 bg-[#1A1D26]/80 px-2 py-2">
      <div className="relative h-10 w-10 overflow-hidden rounded-md bg-[#0C0E15]">
        {item.image ? (
          <Image
            alt={item.displayName || unnamedLabel}
            className="h-full w-full object-cover"
            height={56}
            src={item.image}
            width={56}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-[#1A1D26] to-[#323951] text-sm font-semibold text-[#EA384D]">
            {(item.displayName || unnamedLabel).charAt(0).toUpperCase()}
          </div>
        )}
        {item.quantity > 1 && (
          <span className="absolute right-0 top-0 rounded-bl bg-[#0C0E15]/80 px-1 text-[10px] text-white">
            ×{item.quantity}
          </span>
        )}
        <div className={`absolute bottom-0 left-0 h-1 w-full ${typeColor}`} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">
          {item.displayName || unnamedLabel}
        </p>
        <div className="flex items-center gap-2 text-[11px] text-white/50">
          {rarityLabel && <span className={cn("font-semibold", typeColor)}>{rarityLabel}</span>}
          {item.quantity > 1 && (
            <span>
              {qtyLabel}: {item.quantity}
            </span>
          )}
        </div>
      </div>

      <div
        className={cn(
          "flex items-center gap-1 text-xs font-semibold",
          type === "give" ? "text-emerald-500" : "text-[#EA384D]",
        )}
      >
        <CoinIcon />
        <span>{formatNumber(value)}</span>
      </div>
    </div>
  );
}

function LobbyItemPreview({ item }: { item: TradeItemWithMeta }) {
  const rarityKey = (item.chroma ? "CHROMA" : (item.rarity ?? "COMMON")) as ItemStyleKey;
  const { typeColor } = getItemCardStylings(rarityKey);

  return (
    <div className="relative flex h-11 w-11 min-w-11 items-center justify-center overflow-hidden rounded-md bg-[#0C0E15]">
      {item.image ? (
        <Image
          alt={item.displayName}
          className="h-full w-full object-cover"
          height={60}
          src={item.image}
          width={60}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-[#1A1D26] to-[#323951] text-xs font-semibold text-[#EA384D]">
          {item.displayName.charAt(0).toUpperCase()}
        </div>
      )}
      {item.quantity > 1 && (
        <span className="absolute bottom-0 right-0 rounded-tl bg-[#0C0E15]/80 px-1 text-[10px] text-white">
          {item.quantity}
        </span>
      )}
      <div className={`absolute bottom-0 left-0 h-1 w-full ${typeColor}`} />
    </div>
  );
}

function formatTradeStatus(status?: string | null) {
  if (!status) return "PENDING";
  return status.replace(/_/g, " ").toUpperCase();
}

function formatNumber(value: number) {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
}

const CancelTradePopOver = function CancelTradePopOver({
  onCancelTrade,
  isCancelTradeLoading,
  predictedCooldownSeconds,
  isPredictingCooldown,
  onPrepareCancelWarning,
}: {
  onCancelTrade: () => void;
  isCancelTradeLoading: boolean;
  predictedCooldownSeconds: number | null;
  isPredictingCooldown: boolean;
  onPrepareCancelWarning: () => void;
}) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const cooldownText = isPredictingCooldown
    ? "..."
    : predictedCooldownSeconds != null
      ? `${predictedCooldownSeconds}s`
      : "?";

  return (
    <Popover
      showArrow
      backdrop="blur"
      isOpen={isOpen}
      onOpenChange={(nextOpen) => {
        setIsOpen(nextOpen);
        if (nextOpen) onPrepareCancelWarning();
      }}
    >
      <PopoverTrigger>
        <Button
          className="bg-btn-grad border-roblox border-1 text-white font-semibold"
          isLoading={isCancelTradeLoading}
        >
          {t("COMMON.CANCEL_TRADE")}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="px-4 py-2 flex flex-col gap-2">
        <p className="text-white font-semibold">
          {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.TITLE")}
        </p>
        <p className="text-white/70 text-sm font-normal">
          {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.DESCRIPTION")}
        </p>
        <div className="rounded-md border border-[#f5a52466] bg-[#f5a5241a] p-3">
          <p className="text-[#f5a524] text-[11px] font-semibold uppercase tracking-wide">
            Warning
          </p>
          <p className="mt-1 text-white/90 text-sm leading-tight">
            After cancelling, you must wait{" "}
            <span className="inline-block text-[#f5a524] text-xl font-black leading-none">
              {cooldownText}
            </span>{" "}
            before starting a new trade.
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <Button
            className="h-fit w-fit px-4 py-2 bg-btn-grad hover:to-black"
            isLoading={isCancelTradeLoading}
            variant="solid"
            onPress={() => {
              onCancelTrade();
              setIsOpen(false);
            }}
          >
            {t("COMMON.CONFIRM")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};

const JoinTradeLobbyModal = function JoinTradeLobbyModal({
  isDrawerOpened,
  onOpenChange,
  onClose,
  onCancelCooldownResolved,
}: IStartTradeModal) {
  const t = useTranslations();
  const activeTrade = useTradeStore((state) => state.activeTrade);
  const clearActiveTrade = useTradeStore((state) => state.clearActiveTrade);
  const isTradeActive = Boolean(activeTrade);
  const isModalOpen = isTradeActive || isDrawerOpened;
  const [predictedCooldownSeconds, setPredictedCooldownSeconds] = useState<number | null>(null);
  const [isPredictingCooldown, setIsPredictingCooldown] = useState(false);

  const handleClose = useCallback(() => {
    if (!isTradeActive) {
      onClose();
    }
  }, [isTradeActive, onClose]);

  const handleOpenChange = useCallback(() => {
    if (!isTradeActive) {
      onOpenChange();
    }
  }, [isTradeActive, onOpenChange]);

  useEffect(() => {
    if (!isTradeActive && isDrawerOpened) {
      onClose();
    }
  }, [isTradeActive, isDrawerOpened, onClose]);

  const prepareCancelWarning = useCallback(async () => {
    setIsPredictingCooldown(true);
    try {
      const tradeHistory = await trades.getPastTrades();
      setPredictedCooldownSeconds(getNextCancellationCooldownFromHistory(tradeHistory));
    } catch (error) {
      console.error("Failed to calculate next cancellation cooldown", error);
      setPredictedCooldownSeconds(null);
    } finally {
      setIsPredictingCooldown(false);
    }
  }, []);

  const { mutate: cancelTrade, isPending: isCancelTradeLoading } = useCancelTrade(
    async () => {
      handleClose();
      clearActiveTrade();

      if (!onCancelCooldownResolved) return;

      try {
        const tradeHistory = await trades.getPastTrades();
        const cooldownRemaining = getCancellationCooldownRemainingFromHistory(tradeHistory);
        if (cooldownRemaining > 0) {
          onCancelCooldownResolved(cooldownRemaining);
        }
      } catch (error) {
        console.error("Failed to fetch cooldown from trade history", error);
      }
    },
    (error) => {
      console.log("cancel trade error", error);
      addToast({
        title: t("PAGES.TRADE.CANCEL.ERROR.TITLE"),
        description: t("PAGES.TRADE.CANCEL.ERROR.GENERIC.DESCRIPTION"),
        color: "danger",
      });
    },
  );

  const handleCancelTrade = useCallback(() => {
    cancelTrade();
  }, [cancelTrade]);

  return (
    <ModalContainer
      hideCloseButton
      backdrop="opaque"
      classes="flex justify-end min-[786px]:justify-center items-center relative max-w-max"
      isDismissable={false}
      isDrawerOpened={isModalOpen}
      onClose={handleClose}
      onOpenChange={handleOpenChange}
    >
      <div className="w-full max-w-auto min-[786px]:max-w-[700px] h-fit p-4 min-[786px]:p-6 bg-gray-900 rounded-lg flex-col justify-center items-start gap-8 flex">
        <div className="w-full grid justify-center items-start grid-cols-[1fr_22px] gap-4 min-[786px]:gap-16">
          <div className="flex-col justify-start items-start gap-3 flex">
            <p className="text-white text-lg font-bold ">
              {t("PAGES.TRADE.JOIN_TRADE_LOBBY.TITLE")}
            </p>
            <p className="text-white/70 text-sm font-normal ">
              {t("PAGES.TRADE.JOIN_TRADE_LOBBY.DESCRIPTION")}
            </p>
            {activeTrade?.id && (
              <button
                className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#1A1D26] border border-[#323951]/40 hover:bg-[#232837] transition-colors group"
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(activeTrade.id);
                  addToast({
                    title: "Copied!",
                    color: "success",
                  });
                }}
              >
                <span className="text-xs text-white/60">Trade ID:</span>
                <span className="text-xs font-mono text-white/90">{activeTrade.id}</span>
                <CopyIcon
                  className="text-white/40 group-hover:text-white/70 transition-colors"
                  size={14}
                />
              </button>
            )}
          </div>
          <Button
            aria-label="Close"
            className="w-[22px] h-[22px] p-0 min-w-[22px] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isTradeActive}
            onPress={handleClose}
          >
            <ArrowRightIcon color="#ffffff" height={22} width={22} />
          </Button>
        </div>
        <div className="flex-1 w-full overflow-y-scroll max-h-[calc(100dvh-20rem)]">
          <ChooseLobby onClose={handleClose} />
        </div>
        <div className="w-full flex justify-end">
          <CancelTradePopOver
            isCancelTradeLoading={isCancelTradeLoading}
            onCancelTrade={handleCancelTrade}
            isPredictingCooldown={isPredictingCooldown}
            onPrepareCancelWarning={prepareCancelWarning}
            predictedCooldownSeconds={predictedCooldownSeconds}
          />
        </div>
      </div>
    </ModalContainer>
  );
};

export default memo(JoinTradeLobbyModal);
