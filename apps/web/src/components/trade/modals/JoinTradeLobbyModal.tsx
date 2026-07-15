import { BotTradeStatus, TradeRole } from "@bloxswaps/database";
import type {
  BotTradeResponseDto,
  CancelOngoingTradesResponseDto,
} from "@bloxswaps/dto";
import {
  Button,
  Checkbox,
  cn,
  Label,
  Modal,
  Popover,
  toast,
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
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import { useNextCancellationCooldownQuery } from "@web/src/hooks/trade/useNextCancellationCooldownQuery";
import { useCancelTrade } from "@web/src/hooks/trade/useTrade";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { isConflict } from "@web/src/lib/api/instance";
import { usePreferencesStore } from "@web/src/stores/preferences";
import { useProductsStore } from "@web/src/stores/products";
import { useTradeStore } from "@web/src/stores/trade";
import { useTranslations } from "next-intl";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ItemSection, type TradeItemWithMeta } from "./TradeItems";

interface IStartTradeModal {
  isDrawerOpened: boolean;
  onClose: () => void;
  onCancelCooldownResolved?: (
    cooldownSeconds: CancelOngoingTradesResponseDto["cooldownSeconds"],
  ) => void;
}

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
  step: Pick<BotTradeResponseDto, "executionOrder" | "bot">;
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
                ? "bg-accent/20 text-accent"
                : isActive
                  ? "bg-accent/20 text-accent"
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
                  ? "text-accent/70"
                  : "text-white/30",
          )}
        >
          {step.bot.name}
        </span>
      </button>
      {/* Connecting line */}
      {index < total - 1 && (
        <div
          className={cn(
            "w-4 h-px mx-1 shrink-0",
            isCompleted ? "bg-emerald-500/20" : "bg-white/6",
          )}
        />
      )}
    </div>
  );
}

function StepperArrow({
  side,
  visible,
  onClick,
}: {
  side: "start" | "end";
  visible: boolean;
  onClick: () => void;
}) {
  const isStart = side === "start";
  return (
    <button
      aria-hidden={!visible}
      aria-label={isStart ? "Scroll steps left" : "Scroll steps right"}
      className={cn(
        "absolute top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-overlay/90 text-white/70 backdrop-blur-sm transition-opacity duration-150 hover:border-white/20 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        isStart ? "inset-s-3" : "inset-e-3",
        visible ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      tabIndex={visible ? 0 : -1}
      type="button"
      onClick={onClick}
    >
      {isStart ? (
        <CaretLeftIcon className="rtl:rotate-180" size={14} weight="bold" />
      ) : (
        <CaretRightIcon className="rtl:rotate-180" size={14} weight="bold" />
      )}
    </button>
  );
}

function Stepper({
  steps,
  viewedIndex,
  activeExecutionOrder,
  onStepClick,
}: {
  steps: Pick<BotTradeResponseDto, "executionOrder" | "status" | "bot">[];
  viewedIndex: number;
  activeExecutionOrder: BotTradeResponseDto["executionOrder"] | null;
  onStepClick: (index: number) => void;
}) {
  const isRTL = useIsRTL();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollStart, setCanScrollStart] = useState(false);
  const [canScrollEnd, setCanScrollEnd] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      // In RTL, scrollLeft is negative in modern browsers; use absolute distance.
      const offset = Math.abs(el.scrollLeft);
      setCanScrollStart(offset > 1);
      setCanScrollEnd(offset < max - 1);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  // Keep the viewed step in view as the user paginates.
  useEffect(() => {
    const node = scrollRef.current?.children[viewedIndex] as
      | HTMLElement
      | undefined;
    node?.scrollIntoView({
      behavior: "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }, [viewedIndex]);

  const handleScroll = (direction: "start" | "end") => {
    const el = scrollRef.current;
    if (!el) return;
    const sign = direction === "end" ? 1 : -1;
    el.scrollBy({ left: (isRTL ? -sign : sign) * 220, behavior: "smooth" });
  };

  return (
    <div className="relative -mx-6 -mt-4 border-b border-border">
      <div
        ref={scrollRef}
        className="flex items-center overflow-x-auto px-6 py-3 scrollbar-none [&::-webkit-scrollbar]:hidden"
        style={{
          maskImage: `linear-gradient(to right, transparent 0, black ${canScrollStart ? "32px" : "0"}, black calc(100% - ${canScrollEnd ? "32px" : "0px"}), transparent 100%)`,
          WebkitMaskImage: `linear-gradient(to right, transparent 0, black ${canScrollStart ? "32px" : "0"}, black calc(100% - ${canScrollEnd ? "32px" : "0px"}), transparent 100%)`,
        }}
      >
        {steps.map((step, index) => (
          <StepIndicator
            key={`step-${step.executionOrder}`}
            index={index}
            isActive={step.executionOrder === activeExecutionOrder}
            isCompleted={step.status === BotTradeStatus.COMPLETED}
            isFailed={step.status === BotTradeStatus.CANCELLED}
            isViewed={index === viewedIndex}
            onClick={() => onStepClick(index)}
            step={step}
            total={steps.length}
          />
        ))}
      </div>

      <StepperArrow
        side="start"
        visible={canScrollStart}
        onClick={() => handleScroll("start")}
      />
      <StepperArrow
        side="end"
        visible={canScrollEnd}
        onClick={() => handleScroll("end")}
      />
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
  const t = useTranslations();
  const totalGive = step.giveItems.reduce((a, i) => a + i.quantity, 0);
  const totalReceive = step.receiveItems.reduce((a, i) => a + i.quantity, 0);

  return (
    <div className="space-y-3">
      {/* Bot info */}
      <div className="flex items-center gap-3">
        <RobloxAvatar
          alt={step.bot.name}
          className="h-10 w-10 shrink-0"
          src={step.bot.image || ""}
        />
        <div className="min-w-0">
          <p className="text-white/90 text-sm font-semibold truncate">
            {step.bot.name}
          </p>
          <p className="text-white/30 text-[11px]">
            {t("PAGES.TRADE.JOIN_TRADE_LOBBY.STEP", {
              order: step.executionOrder,
            })}
          </p>
        </div>
      </div>

      {/* Give items */}
      <ItemSection
        items={step.giveItems}
        label={t("PAGES.TRADE.JOIN_TRADE_LOBBY.YOU_PROVIDE")}
        count={totalGive}
        totalValue={step.giveValue}
        tradeRole={TradeRole.USER}
        emptyLabel={noItemsText}
      />

      {/* Receive items */}
      <ItemSection
        items={step.receiveItems}
        label={t("PAGES.TRADE.JOIN_TRADE_LOBBY.YOU_RECEIVE")}
        count={totalReceive}
        totalValue={step.receiveValue}
        tradeRole={TradeRole.APP}
        emptyLabel={noItemsText}
      />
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
    "h-10 rounded-[12px] px-4 text-xs font-semibold transition-colors",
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

/* ─── Main Modal ─── */

const JoinTradeLobbyModal = function JoinTradeLobbyModal({
  isDrawerOpened,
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
      ({ cooldownSeconds }) => {
        handleClose();
        clearActiveTrade();
        onCancelCooldownResolved?.(cooldownSeconds);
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

  const decoratedSteps = useMemo(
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
  const lastActiveOrderRef = useRef<number | null>(null);

  // Auto-jump only when the active step actually advances (e.g. a step finishes),
  // so the user can freely browse other steps without being snapped back on refresh.
  useEffect(() => {
    if (activeExecutionOrder == null) return;
    if (lastActiveOrderRef.current === activeExecutionOrder) return;
    const idx = decoratedSteps.findIndex(
      (s) => s.executionOrder === activeExecutionOrder,
    );
    if (idx < 0) return;
    lastActiveOrderRef.current = activeExecutionOrder;
    setViewedIndex(idx);
  }, [activeExecutionOrder, decoratedSteps]);

  const viewedStep = decoratedSteps[viewedIndex];
  const isViewingActiveStep =
    viewedStep?.executionOrder === activeExecutionOrder;
  const canGoPrev = viewedIndex > 0;
  const canGoNext = viewedIndex < decoratedSteps.length - 1;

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
          <Modal.Dialog className="sm:max-w-[520px]">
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
              {/* Stepper */}
              {decoratedSteps.length > 1 && (
                <Stepper
                  activeExecutionOrder={activeExecutionOrder}
                  steps={decoratedSteps}
                  viewedIndex={viewedIndex}
                  onStepClick={setViewedIndex}
                />
              )}

              {/* Content — paginated, one step at a time */}
              {viewedStep ? (
                <StepContent step={viewedStep} noItemsText={noItemsText} />
              ) : (
                <p className="text-white/25 text-xs text-center py-8">
                  {t("PAGES.TRADE.JOIN_TRADE_LOBBY.NO_STEPS_FOUND")}
                </p>
              )}

              {/* Pagination arrows (only if multiple steps) */}
              {decoratedSteps.length > 1 && (
                <div className="-mx-6 -mb-4 flex items-center justify-between border-t border-border px-6 py-3">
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
                    <span>{t("PAGES.TRADE.JOIN_TRADE_LOBBY.PREV")}</span>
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
                    <span>{t("PAGES.TRADE.JOIN_TRADE_LOBBY.NEXT")}</span>
                    <CaretRightIcon size={12} />
                  </button>
                </div>
              )}
            </Modal.Body>

            <Modal.Footer className="flex-wrap justify-between gap-2">
              <CancelTradePopOver
                isCancelTradeLoading={isCancelTradeLoading}
                isPredictingCooldown={isPredictingCooldown}
                onCancelTrade={handleCancelTrade}
                predictedCooldownSeconds={predictedCooldownSeconds}
              />

              <div className="flex flex-wrap items-center gap-2">
                {/* Join Lobby */}
                <Button
                  aria-label="Join Private Lobby"
                  className={cn(
                    "h-10 rounded-[12px] px-4 text-xs font-semibold transition-colors",
                    viewedStep?.joinUrl
                      ? "bg-btn-grad text-white shadow-sm"
                      : "bg-white/2 border border-white/6 text-white/20 cursor-not-allowed",
                  )}
                  isDisabled={!viewedStep?.joinUrl}
                  onPress={() => {
                    if (viewedStep?.joinUrl) {
                      window.open(viewedStep.joinUrl, "_blank");
                      handleClose();
                    }
                  }}
                >
                  <span className="flex items-center gap-1.5">
                    <LinkSimpleIcon size={14} />
                    <span>{t("PAGES.TRADE.JOIN_TRADE_LOBBY.JOIN_LOBBY")}</span>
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
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};

export default memo(JoinTradeLobbyModal);
