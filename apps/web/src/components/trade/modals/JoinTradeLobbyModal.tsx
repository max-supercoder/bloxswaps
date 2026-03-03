import { BotTradeStatus } from "@bloxswaps/database";
import {
  addToast,
  Avatar,
  Button,
  Checkbox,
  cn,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollShadow,
} from "@heroui/react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  CheckCircleIcon,
  CopyIcon,
  LinkSimpleIcon,
  ShieldWarningIcon,
  UserPlusIcon,
  WarningCircleIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import ModalContainer from "@web/src/components/ui/modals/ModalContainer";
import {
  getCancellationCooldownRemainingFromHistory,
  getNextCancellationCooldownFromHistory,
} from "@web/src/hooks/trade/cancellationCooldown";
import { useCancelTrade } from "@web/src/hooks/trade/useTrade";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { trades } from "@web/src/lib/api/trades";
import { abbreviatePrice } from "@web/src/lib/utils";
import { usePreferencesStore } from "@web/src/stores/preferences";
import { useProductsStore } from "@web/src/stores/products";
import { useTradeStore } from "@web/src/stores/trade";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import CoinIcon from "../../ui/icons/CoinIcon";
import { getRarityColor, getRarityGradient } from "../cards/utils/color";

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

const CHROMA_BORDER =
  "linear-gradient(90deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)";

/* ─── Stepper ─── */

function StepIndicator({
  step,
  index,
  total,
  isViewed,
  isActive,
  isCompleted,
  isFailed,
  onClick,
}: {
  step: { executionOrder: number; bot: { name: string; image: string | null } };
  index: number;
  total: number;
  isViewed: boolean;
  isActive: boolean;
  isCompleted: boolean;
  isFailed: boolean;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center shrink-0">
      <button
        className={cn(
          "flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0",
          isViewed ? "bg-white/6" : "hover:bg-white/4",
        )}
        type="button"
        onClick={onClick}
      >
        {/* Step circle */}
        <div
          className={cn(
            "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 transition-colors",
            isCompleted
              ? "bg-emerald-500/20 text-emerald-400"
              : isFailed
                ? "bg-[#EA384D]/20 text-[#EA384D]"
                : isActive
                  ? "bg-[#EA384D]/20 text-[#EA384D]"
                  : "bg-white/6 text-white/30",
          )}
        >
          {isCompleted ? (
            <CheckCircleIcon size={14} weight="fill" />
          ) : isFailed ? (
            <XCircleIcon size={14} weight="fill" />
          ) : (
            step.executionOrder
          )}
        </div>
        {/* Bot name */}
        <span
          className={cn(
            "text-[11px] font-medium truncate max-w-[70px]",
            isViewed
              ? "text-white/80"
              : isCompleted
                ? "text-emerald-400/70"
                : isFailed
                  ? "text-[#EA384D]/70"
                  : "text-white/30",
          )}
        >
          {step.bot.name}
        </span>
      </button>
      {/* Connecting line */}
      {index < total - 1 && (
        <div
          className={cn("w-4 h-px mx-1 shrink-0", isCompleted ? "bg-emerald-500/20" : "bg-white/6")}
        />
      )}
    </div>
  );
}

/* ─── Step Content ─── */

function StepContent({
  step,
  noItemsText,
}: {
  step: {
    bot: { name: string; image: string | null; id: string };
    giveItems: TradeItemWithMeta[];
    receiveItems: TradeItemWithMeta[];
    giveValue: number;
    receiveValue: number;
    status: BotTradeStatus;
    executionOrder: number;
  };
  noItemsText: string;
}) {
  const totalGive = step.giveItems.reduce((a, i) => a + i.quantity, 0);
  const totalReceive = step.receiveItems.reduce((a, i) => a + i.quantity, 0);

  return (
    <div className="space-y-3">
      {/* Bot info */}
      <div className="flex items-center gap-3">
        <Avatar alt={step.bot.name} className="h-10 w-10 shrink-0" src={step.bot.image || ""} />
        <div className="min-w-0">
          <p className="text-white/90 text-sm font-semibold truncate">{step.bot.name}</p>
          <p className="text-white/30 text-[11px]">Step {step.executionOrder}</p>
        </div>
      </div>

      {/* Give items */}
      <ItemSection
        items={step.giveItems}
        label="YOU PROVIDE"
        count={totalGive}
        totalValue={step.giveValue}
        type="give"
        emptyLabel={noItemsText}
      />

      {/* Receive items */}
      <ItemSection
        items={step.receiveItems}
        label="YOU RECEIVE"
        count={totalReceive}
        totalValue={step.receiveValue}
        type="receive"
        emptyLabel={noItemsText}
      />
    </div>
  );
}

/* ─── Item Section ─── */

function ItemSection({
  items,
  label,
  count,
  totalValue,
  type,
  emptyLabel,
}: {
  items: TradeItemWithMeta[];
  label: string;
  count: number;
  totalValue: number;
  type: "give" | "receive";
  emptyLabel: string;
}) {
  const accentClass = type === "give" ? "text-emerald-500" : "text-[#EA384D]";

  return (
    <div className="rounded-lg border border-white/6 overflow-hidden">
      {/* Section header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/6 bg-white/2">
        <div className="flex items-center gap-2">
          <span className={cn("text-[10px] font-semibold uppercase tracking-wider", accentClass)}>
            {label}
          </span>
          <span className="text-[10px] text-white/25 bg-white/4 px-1.5 py-0.5 rounded">
            {count} {count === 1 ? "item" : "items"}
          </span>
        </div>
        <div className="flex items-center gap-1 text-[11px] text-white/40">
          <CoinIcon />
          <span>{formatNumber(totalValue)}</span>
        </div>
      </div>

      {/* Item grid — mirrors the main trade page GridItemCard style */}
      {items.length > 0 ? (
        <div className="grid grid-cols-4 auto-rows-[6.5rem] gap-px bg-white/4">
          {items.map((item, idx) => (
            <MiniItemCard key={`${item.id}-${idx}`} item={item} type={type} />
          ))}
          {/* Dotted filler cells to complete the last row */}
          {items.length % 4 !== 0 &&
            Array.from({ length: 4 - (items.length % 4) }).map((_, i) => (
              <div
                key={`filler-${type}-${items.length}-${i}`}
                className="h-full w-full bg-[#0c0f18] border border-dashed border-white/6 flex items-center justify-center"
              >
                <svg
                  className="w-4 h-4 text-white/8"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
              </div>
            ))}
        </div>
      ) : (
        <p className="py-4 text-center text-xs text-white/25 italic">{emptyLabel}</p>
      )}
    </div>
  );
}

/* ─── Mini Item Card (same visual language as GridItemCard) ─── */

function MiniItemCard({ item, type }: { item: TradeItemWithMeta; type: "give" | "receive" }) {
  const rarityColor = item.chroma ? "#FE02D3" : getRarityColor(item.rarity ?? "COMMON");
  const rarityGradient = getRarityGradient(item.rarity ?? "COMMON");
  const value = type === "give" ? item.buyPrice * item.quantity : item.sellPrice * item.quantity;
  const priceDisplay = useMemo(() => {
    const d = new Decimal(value);
    if (d.gte(1000)) return abbreviatePrice(value.toString());
    if (d.gte(1)) return d.toFixed(1);
    return d.toFixed(0);
  }, [value]);

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        background: rarityGradient,
        borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
      }}
    >
      {item.chroma && (
        <div
          className="absolute bottom-0 left-0 right-0 h-0.5"
          style={{ background: CHROMA_BORDER }}
        />
      )}

      {item.quantity > 1 && (
        <span className="absolute top-0.5 right-0.5 z-10 text-[9px] font-semibold text-white/80 bg-black/50 px-0.5 rounded">
          x{item.quantity}
        </span>
      )}

      <div className="flex flex-col h-full w-full p-1">
        <div className="flex items-center justify-center flex-1">
          <div className="relative w-11 h-11">
            {item.image ? (
              <Image
                alt={item.displayName}
                className="object-contain"
                height={88}
                src={item.image}
                unoptimized
                width={88}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-white/15">
                {item.displayName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
        </div>

        <div className="mt-auto">
          <p className="text-[8px] font-medium text-white/80 line-clamp-1 leading-tight">
            {item.displayName}
          </p>
          <div className="flex items-center mt-px">
            <CoinIcon className="w-2.5 h-2.5" />
            <span className="text-[9px] font-medium text-white/40 ml-0.5">{priceDisplay}</span>
          </div>
        </div>
      </div>
    </div>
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
    <Popover showArrow backdrop="blur" isOpen={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger>
        <Button
          className="h-9 px-4 bg-white/4 border border-white/8 text-white/60 text-xs font-semibold rounded-lg hover:bg-white/6 transition-colors"
          isLoading={isCancelTradeLoading}
          variant="flat"
        >
          {t("COMMON.CANCEL_TRADE")}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="bg-[#0c0f18] border border-white/8 px-4 py-3 flex flex-col gap-2.5 rounded-xl">
        <p className="text-white/90 text-sm font-semibold">
          {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.TITLE")}
        </p>
        <p className="text-white/40 text-xs">
          {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.DESCRIPTION")}
        </p>
        <div className="rounded-lg border border-amber-500/15 bg-amber-500/5 p-2.5">
          <div className="flex items-center gap-1.5">
            <WarningCircleIcon className="text-amber-500/70 shrink-0" size={14} weight="fill" />
            <p className="text-white/70 text-[11px] leading-snug">
              After cancelling, you must wait{" "}
              <span className="text-amber-400 font-bold">{cooldownText}</span> before starting a new
              trade.
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-0.5">
          <Button
            className="h-8 px-3 text-xs bg-white/4 border border-white/8 text-white/50 rounded-lg"
            variant="flat"
            onPress={() => setIsOpen(false)}
          >
            {t("COMMON.CANCEL")}
          </Button>
          <Button
            className="h-8 px-3 text-xs bg-[#EA384D] text-white font-semibold rounded-lg"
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
  const setHideAddBotWarning = usePreferencesStore((s) => s.setHideAddBotWarning);

  const handleConfirm = useCallback(() => {
    if (dontShowAgain) {
      setHideAddBotWarning(true);
    }
    setIsOpen(false);
    onConfirm();
  }, [dontShowAgain, onConfirm, setHideAddBotWarning]);

  const buttonClassName = cn(
    "h-9 px-4 text-xs font-semibold rounded-lg transition-colors",
    !isDisabled
      ? "bg-white/6 border border-white/8 text-white/70 hover:bg-white/10"
      : "bg-white/2 border border-white/6 text-white/20 cursor-not-allowed",
  );

  const buttonContent = (
    <span className="flex items-center gap-1.5">
      <UserPlusIcon size={14} />
      <span>Add Bot</span>
    </span>
  );

  if (hideAddBotWarning) {
    return (
      <Button
        aria-label="Add Bot"
        className={buttonClassName}
        disabled={isDisabled}
        onPress={onConfirm}
      >
        {buttonContent}
      </Button>
    );
  }

  return (
    <Popover showArrow backdrop="blur" isOpen={isOpen} onOpenChange={setIsOpen} placement="top">
      <PopoverTrigger>
        <Button
          aria-label="Add Bot"
          className={buttonClassName}
          disabled={isDisabled}
        >
          {buttonContent}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="bg-[#0c0f18] border border-white/8 px-4 py-3 flex flex-col gap-2.5 rounded-xl max-w-[300px]">
        {/* Header */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0">
            <ShieldWarningIcon className="text-amber-500" size={16} weight="fill" />
          </div>
          <p className="text-white/90 text-sm font-semibold">
            {t("PAGES.TRADE.ADD_BOT_WARNING.TITLE")}
          </p>
        </div>

        {/* Warning body */}
        <p className="text-white/40 text-xs leading-relaxed">
          {t("PAGES.TRADE.ADD_BOT_WARNING.DESCRIPTION")}
        </p>

        {/* Bot name callout */}
        {botName && (
          <div className="rounded-lg border border-amber-500/15 bg-amber-500/5 p-2.5">
            <div className="flex items-center gap-1.5">
              <WarningCircleIcon className="text-amber-500/70 shrink-0" size={14} weight="fill" />
              <p className="text-white/70 text-[11px] leading-snug">
                {t("PAGES.TRADE.ADD_BOT_WARNING.VERIFY_BOT")}{" "}
                <span className="text-amber-400 font-bold">{botName}</span>
              </p>
            </div>
          </div>
        )}

        {/* Never show again */}
        <Checkbox
          size="sm"
          isSelected={dontShowAgain}
          onValueChange={setDontShowAgain}
          classNames={{
            base: "m-0 py-0.5",
            wrapper:
              "bg-transparent ring-white/15 ring-1 group-data-[selected=true]:ring-transparent rounded h-3.5 w-3.5 group-data-[selected=true]:bg-linear-to-r group-data-[selected=true]:from-[#D31027] group-data-[selected=true]:to-[#EA384D] after:rounded after:absolute after:w-full after:h-full after:bg-transparent",
            label: "text-[11px] text-white/30 group-data-[selected=true]:text-white/60 transition-colors",
            icon: "w-2 h-2 text-white",
          }}
        >
          {t("PAGES.TRADE.ADD_BOT_WARNING.NEVER_SHOW_AGAIN")}
        </Checkbox>

        {/* Actions */}
        <div className="flex justify-end gap-2 mt-0.5">
          <Button
            className="h-8 px-3 text-xs bg-white/4 border border-white/8 text-white/50 rounded-lg"
            variant="flat"
            onPress={() => setIsOpen(false)}
          >
            {t("COMMON.CANCEL")}
          </Button>
          <Button
            className="h-8 px-3 text-xs bg-btn-grad text-white font-semibold rounded-lg"
            variant="solid"
            onPress={handleConfirm}
          >
            {t("COMMON.CONFIRM")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};

/* ─── Helpers ─── */

function formatNumber(value: number) {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
}

/* ─── Main Modal ─── */

const JoinTradeLobbyModal = function JoinTradeLobbyModal({
  isDrawerOpened,
  onOpenChange,
  onClose,
  onCancelCooldownResolved,
}: IStartTradeModal) {
  const t = useTranslations();
  const activeTrade = useTradeStore((state) => state.activeTrade);
  const currentStep = useTradeStore((state) => state.currentStep);
  const clearActiveTrade = useTradeStore((state) => state.clearActiveTrade);
  const isTradeActive = Boolean(activeTrade);
  const isModalOpen = isTradeActive || isDrawerOpened;
  const isMobile = useIsMobile();
  const { allItems } = useProductsStore();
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

  // Pre-calculate cooldown when modal opens so it's ready instantly
  useEffect(() => {
    if (!isModalOpen) return;
    let ignore = false;

    setIsPredictingCooldown(true);
    trades
      .getPastTrades()
      .then((tradeHistory) => {
        if (ignore) return;
        setPredictedCooldownSeconds(getNextCancellationCooldownFromHistory(tradeHistory));
      })
      .catch((error) => {
        if (ignore) return;
        console.error("Failed to calculate next cancellation cooldown", error);
        setPredictedCooldownSeconds(null);
      })
      .finally(() => {
        if (!ignore) setIsPredictingCooldown(false);
      });

    return () => {
      ignore = true;
    };
  }, [isModalOpen]);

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

  /* ─── Data processing ─── */

  const noItemsText = t("PAGES.TRADE.VIEW_TRADE.NO_ITEMS_SELECTED");

  const steps = useMemo(
    () => [...(activeTrade?.botTrades ?? [])].sort((a, b) => a.executionOrder - b.executionOrder),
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
            displayName: details?.displayName || "Unknown Item",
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
    [getItemDetails, getJoinUrl, getProfileUrl, steps],
  );

  /* ─── Pagination state ─── */

  const activeExecutionOrder = currentStep?.executionOrder ?? null;

  const [viewedIndex, setViewedIndex] = useState(0);

  // Sync viewed index to active step when it changes
  useEffect(() => {
    if (activeExecutionOrder != null) {
      const idx = decoratedSteps.findIndex((s) => s.executionOrder === activeExecutionOrder);
      if (idx >= 0) setViewedIndex(idx);
    }
  }, [activeExecutionOrder, decoratedSteps]);

  const viewedStep = decoratedSteps[viewedIndex];
  const isViewingActiveStep = viewedStep?.executionOrder === activeExecutionOrder;
  const canGoPrev = viewedIndex > 0;
  const canGoNext = viewedIndex < decoratedSteps.length - 1;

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
      <div className="w-full min-[786px]:w-[440px] bg-[#0c0f18] border border-white/8 rounded-xl overflow-hidden flex flex-col max-h-[85dvh]">
        {/* Header */}
        <div className="px-5 pt-5 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-white/90 text-sm font-semibold">
                {t("PAGES.TRADE.JOIN_TRADE_LOBBY.TITLE")}
              </p>
              <p className="text-white/30 text-xs mt-0.5">
                {t("PAGES.TRADE.JOIN_TRADE_LOBBY.DESCRIPTION")}
              </p>
            </div>
            {/* Trade ID chip */}
            {activeTrade?.id && (
              <button
                className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/4 border border-white/6 hover:bg-white/6 transition-colors shrink-0 cursor-pointer"
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(activeTrade.id);
                  addToast({ title: "Copied!", color: "success" });
                }}
              >
                <span className="text-[10px] font-mono text-white/40 max-w-20 truncate">
                  {activeTrade.id}
                </span>
                <CopyIcon className="text-white/25" size={11} />
              </button>
            )}
          </div>
        </div>

        {/* Stepper */}
        {decoratedSteps.length > 1 && (
          <>
            <div className="w-full h-px bg-white/5" />
            <ScrollShadow
              hideScrollBar={false}
              className="px-5 py-2.5 flex items-center"
              orientation="horizontal"
            >
              {decoratedSteps.map((step, index) => {
                const isCompleted = step.status === BotTradeStatus.COMPLETED;
                const isFailed =
                  step.status === BotTradeStatus.TIMED_OUT ||
                  step.status === BotTradeStatus.CANCELLED;
                const isActive = step.executionOrder === activeExecutionOrder;
                const isViewed = index === viewedIndex;

                return (
                  <StepIndicator
                    key={`step-${step.executionOrder}`}
                    index={index}
                    isActive={isActive}
                    isCompleted={isCompleted}
                    isFailed={isFailed}
                    isViewed={isViewed}
                    onClick={() => setViewedIndex(index)}
                    step={step}
                    total={decoratedSteps.length}
                  />
                );
              })}
            </ScrollShadow>
          </>
        )}

        <div className="w-full h-px bg-white/5" />

        {/* Content — paginated, one step at a time */}
        <div className="flex-1 overflow-y-auto px-5 py-4 min-h-0">
          {viewedStep ? (
            <StepContent step={viewedStep} noItemsText={noItemsText} />
          ) : (
            <p className="text-white/25 text-xs text-center py-8">No trade steps found.</p>
          )}
        </div>

        {/* Pagination arrows (only if multiple steps) */}
        {decoratedSteps.length > 1 && (
          <>
            <div className="w-full h-px bg-white/5" />
            <div className="flex items-center justify-between px-5 py-2">
              <button
                className={cn(
                  "flex items-center gap-1 text-[11px] transition-colors",
                  canGoPrev
                    ? "text-white/50 hover:text-white/80 cursor-pointer"
                    : "text-white/15 cursor-default",
                )}
                disabled={!canGoPrev}
                type="button"
                onClick={() => canGoPrev && setViewedIndex((i) => i - 1)}
              >
                <CaretLeftIcon size={12} />
                <span>Prev</span>
              </button>
              <span className="text-[11px] text-white/25">
                {viewedIndex + 1} / {decoratedSteps.length}
              </span>
              <button
                className={cn(
                  "flex items-center gap-1 text-[11px] transition-colors",
                  canGoNext
                    ? "text-white/50 hover:text-white/80 cursor-pointer"
                    : "text-white/15 cursor-default",
                )}
                disabled={!canGoNext}
                type="button"
                onClick={() => canGoNext && setViewedIndex((i) => i + 1)}
              >
                <span>Next</span>
                <CaretRightIcon size={12} />
              </button>
            </div>
          </>
        )}

        <div className="w-full h-px bg-white/5" />

        {/* Footer — unified action bar */}
        <div className="px-5 py-3 flex items-center justify-between gap-2">
          <CancelTradePopOver
            isCancelTradeLoading={isCancelTradeLoading}
            isPredictingCooldown={isPredictingCooldown}
            onCancelTrade={handleCancelTrade}
            predictedCooldownSeconds={predictedCooldownSeconds}
          />

          <div className="flex items-center gap-2">
            {/* Join Lobby */}
            <Button
              aria-label="Join Private Lobby"
              className={cn(
                "h-9 px-4 text-xs font-semibold rounded-lg transition-colors",
                viewedStep?.joinUrl
                  ? "bg-btn-grad text-white shadow-sm"
                  : "bg-white/2 border border-white/6 text-white/20 cursor-not-allowed",
              )}
              disabled={!viewedStep?.joinUrl}
              onPress={() => {
                if (viewedStep?.joinUrl) {
                  window.open(viewedStep.joinUrl, "_blank");
                  handleClose();
                }
              }}
            >
              <span className="flex items-center gap-1.5">
                <LinkSimpleIcon size={14} />
                <span>Join Lobby</span>
              </span>
            </Button>
            {/* Add Bot */}
            <AddBotWarningPopover
              isDisabled={!isViewingActiveStep || !viewedStep?.addUrl}
              botName={viewedStep?.bot.name}
              onConfirm={() => {
                if (viewedStep?.addUrl) {
                  window.open(viewedStep.addUrl, "_blank");
                  handleClose();
                }
              }}
            />
          </div>
        </div>
      </div>
    </ModalContainer>
  );
};

export default memo(JoinTradeLobbyModal);
