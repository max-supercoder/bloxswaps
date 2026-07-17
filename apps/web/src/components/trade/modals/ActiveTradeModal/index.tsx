import { isDepositLeg, MM2_PLACE_ID } from "@bloxswaps/common";
import { type Bot, BotTradeStatus, TradeRole } from "@bloxswaps/database";
import type {
  BotTradeResponseDto,
  CancelOngoingTradesResponseDto,
  TradeItemResponseDto,
} from "@bloxswaps/dto";
import { cn, Modal, Tabs, toast } from "@heroui/react";
import { CaretDownIcon, CopyIcon, XCircleIcon } from "@phosphor-icons/react";
import { useNextCancellationCooldownQuery } from "@web/src/hooks/trade/useNextCancellationCooldownQuery";
import {
  useCancelBotTrade,
  useCancelTrade,
} from "@web/src/hooks/trade/useTrade";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { isConflict } from "@web/src/lib/api/instance";
import { useProductsStore } from "@web/src/stores/products";
import { useTradeStore } from "@web/src/stores/trade";
import { useTranslations } from "next-intl";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import type { TradeItemWithMeta } from "../TradeItems";
import { BotTradeList } from "./BotTradeList";
import { CancelTradePopover } from "./CancelTradePopover";
import type { DecoratedLeg } from "./types";

interface ActiveTradeModalProps {
  isDrawerOpened: boolean;
  onClose: () => void;
  onCancelCooldownResolved?: (
    cooldownExpiresAt: CancelOngoingTradesResponseDto["cooldownExpiresAt"],
  ) => void;
}

const ActiveTradeModal = function ActiveTradeModal({
  isDrawerOpened,
  onClose,
  onCancelCooldownResolved,
}: ActiveTradeModalProps) {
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
    if (!isTradeActive) onClose();
  }, [isTradeActive, onClose]);

  useEffect(() => {
    if (!isTradeActive && isDrawerOpened) onClose();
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

  /* ─── Per-leg cancel ─── */

  const [cancellingLegId, setCancellingLegId] = useState<
    BotTradeResponseDto["id"] | null
  >(null);

  // Whole-trade and per-leg cancels both terminalize the trade, so only one may run at a time.
  const isCancelling = isCancelTradeLoading || cancellingLegId !== null;

  const handleCancelTrade = useCallback(() => {
    if (isCancelling) return;
    cancelTrade();
  }, [cancelTrade, isCancelling]);

  const { mutate: cancelBotTrade } = useCancelBotTrade(
    ({ cooldownExpiresAt }) => {
      setCancellingLegId(null);
      // The API returns a cooldown only when this cancel ended the whole trade (deposit cancel,
      // or the last withdraw leg). A null cooldown means the trade keeps running — leave the modal
      // open and let the SSE refresh flip the cancelled row to its terminal state.
      if (!cooldownExpiresAt) return;
      // Close eagerly instead of waiting on the SSE refresh, so a delayed stream can't strand the modal.
      handleClose();
      clearActiveTrade();
      onCancelCooldownResolved?.(new Date(cooldownExpiresAt));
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
      // One destructive request at a time — no stacking legs, no racing the whole-trade cancel.
      if (isCancelling) return;
      setCancellingLegId(botTradeId);
      cancelBotTrade(botTradeId);
    },
    [cancelBotTrade, isCancelling],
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
    (itemDetailsId: TradeItemResponseDto["itemDetailsId"]) =>
      allItems.find((i) => i.id === itemDetailsId),
    [allItems],
  );

  const getProfileUrl = useCallback(
    (botId: Bot["id"]) =>
      isMobile
        ? `roblox://navigation/profile_card?userId=${botId}`
        : `https://www.roblox.com/users/${botId}/profile`,
    [isMobile],
  );

  const getJoinUrl = useCallback(
    (linkCode: Bot["linkCode"]) => {
      if (!linkCode) return null;
      return isMobile
        ? `roblox://experiences/start?placeId=${MM2_PLACE_ID}&linkCode=${linkCode}`
        : `https://www.roblox.com/games/${MM2_PLACE_ID}/Murder-Mystery-2?privateServerLinkCode=${linkCode}#!/game-instances`;
    },
    [isMobile],
  );

  const rows: DecoratedLeg[] = useMemo(
    () =>
      steps.map((step) => {
        const joinUrl = getJoinUrl(step.bot.linkCode);
        const addUrl = getProfileUrl(step.bot.id);

        const itemsWithDetails: TradeItemWithMeta[] = step.items.map((item) => {
          const details = getItemDetails(item.itemDetailsId);
          const quantityRaw = Number(item.quantity ?? 1);
          const quantity =
            Number.isNaN(quantityRaw) || quantityRaw <= 0 ? 1 : quantityRaw;

          return {
            ...item,
            quantity,
            displayName:
              details?.displayName || t("PAGES.TRADE.VIEW_TRADE.UNNAMED_ITEM"),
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
    [getItemDetails, getJoinUrl, getProfileUrl, steps, t],
  );

  // Cancelled legs drop out of the active view behind a muted, expandable tally.
  const activeRows = rows.filter(
    (row) => row.status !== BotTradeStatus.CANCELLED,
  );
  const cancelledRows = rows.filter(
    (row) => row.status === BotTradeStatus.CANCELLED,
  );
  const depositRow = activeRows.find((row) => row.isDeposit);
  const withdrawRows = activeRows.filter((row) => !row.isDeposit);
  const depositPending =
    !!depositRow && depositRow.status !== BotTradeStatus.COMPLETED;

  const [selectedTab, setSelectedTab] = useState<"deposit" | "withdraw">(
    depositPending ? "deposit" : "withdraw",
  );
  // Seed on a new trade (the modal can mount before SSE populates it) and follow the
  // deposit settling — move the user from the deposit tab to the withdrawals.
  useEffect(() => {
    if (activeTrade?.id)
      setSelectedTab(depositPending ? "deposit" : "withdraw");
  }, [activeTrade?.id, depositPending]);

  const [showCancelled, setShowCancelled] = useState(false);
  // The modal instance persists across trades, so collapse the cancelled section for each new one.
  useEffect(() => {
    if (activeTrade?.id) setShowCancelled(false);
  }, [activeTrade?.id]);

  const listProps = {
    depositPending,
    cancellingLegId,
    isCancelling,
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
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(activeTrade.id);
                      toast.success(t("COMMON.COPIED"));
                    } catch {
                      // Clipboard blocked/unavailable — don't claim success.
                    }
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
              {activeRows.length === 0 ? (
                <p className="text-white/25 text-xs text-center py-8">
                  {t("PAGES.TRADE.JOIN_TRADE_LOBBY.NO_BOT_TRADES")}
                </p>
              ) : depositRow && withdrawRows.length > 0 ? (
                <>
                  <Tabs
                    className="w-full"
                    selectedKey={selectedTab}
                    onSelectionChange={(key) =>
                      setSelectedTab(key === "deposit" ? "deposit" : "withdraw")
                    }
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
                  </Tabs>
                  {/* Both lists share one grid cell so the body reserves the
                      taller tab's height — switching tabs never resizes the modal. */}
                  <div className="grid pt-3">
                    <div
                      aria-hidden={selectedTab !== "deposit"}
                      className={cn(
                        "col-start-1 row-start-1",
                        selectedTab !== "deposit" && "invisible",
                      )}
                      role="tabpanel"
                    >
                      <BotTradeList
                        rows={[depositRow]}
                        sortable={false}
                        {...listProps}
                      />
                    </div>
                    <div
                      aria-hidden={selectedTab !== "withdraw"}
                      className={cn(
                        "col-start-1 row-start-1",
                        selectedTab !== "withdraw" && "invisible",
                      )}
                      role="tabpanel"
                    >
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
                    </div>
                  </div>
                </>
              ) : (
                <BotTradeList
                  rows={activeRows}
                  sortable={activeRows.length > 1}
                  {...listProps}
                />
              )}
              {cancelledRows.length > 0 && (
                <div className="mt-2">
                  <div className="flex justify-center">
                    <button
                      aria-expanded={showCancelled}
                      className="flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-white/25 transition-colors hover:text-white/45"
                      type="button"
                      onClick={() => setShowCancelled((shown) => !shown)}
                    >
                      <XCircleIcon size={12} weight="fill" />
                      {cancelledRows.length}
                      <CaretDownIcon
                        className={cn(
                          "transition-transform duration-200 motion-reduce:transition-none",
                          showCancelled && "rotate-180",
                        )}
                        size={11}
                        weight="bold"
                      />
                    </button>
                  </div>
                  <div
                    className={cn(
                      "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
                      showCancelled ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                    )}
                  >
                    <div
                      className="min-h-0 overflow-hidden"
                      inert={!showCancelled}
                    >
                      <div className="pt-2 opacity-60">
                        <BotTradeList
                          rows={cancelledRows}
                          sortable={false}
                          {...listProps}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </Modal.Body>

            <Modal.Footer className="justify-start">
              <CancelTradePopover
                isCancelTradeLoading={isCancelTradeLoading}
                isDisabled={cancellingLegId !== null}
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

export default memo(ActiveTradeModal);
