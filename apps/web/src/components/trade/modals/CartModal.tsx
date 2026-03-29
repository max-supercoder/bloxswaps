import { Button, cn, Modal } from "@heroui/react";
import { SwapIcon, TrashIcon } from "@phosphor-icons/react";
import Logo3D from "@web/public/images/tradeArrows.png";
import CooldownCircle from "@web/src/components/trade/CooldownCircle";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useTradeCalculations } from "@web/src/hooks/trade/useTradeCalculations";
import { useAuthStore } from "@web/src/stores/auth";
import {
  type MobileCartTab,
  type SelectableItem,
  useCartStore,
} from "@web/src/stores/cart";
import { useTradeStore } from "@web/src/stores/trade";
import { getItemCardStylings } from "@web/src/utils/itemStyles";
import type Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { FaBoxOpen } from "react-icons/fa";
import { PiHandTapDuotone } from "react-icons/pi";

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTrade: () => void;
  cancelCooldownRemainingSeconds: number | null;
  cancelCooldownInitialSeconds: number | null;
}

const EmptyState = memo(function EmptyState({ message }: { message: string }) {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center space-y-3">
      <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/6 flex items-center justify-center">
        <FaBoxOpen className="text-3xl text-white/20" />
      </div>
      <p className="text-white/70 text-base font-medium leading-tight text-center max-w-xs">
        {message}
      </p>
    </div>
  );
});

const ItemGrid = memo(function ItemGrid({
  items,
  onItemClick,
  isRight,
}: {
  items: SelectableItem[];
  onItemClick: (item: SelectableItem) => void;
  isRight: boolean;
}) {
  const reduceSendItemQuantity = useCartStore((s) => s.reduceSendItemQuantity);
  const reduceReceiveItemQuantity = useCartStore(
    (s) => s.reduceReceiveItemQuantity,
  );
  const increaseSendItemQuantity = useCartStore(
    (s) => s.increaseSendItemQuantity,
  );
  const increaseReceiveItemQuantity = useCartStore(
    (s) => s.increaseReceiveItemQuantity,
  );

  const activeTrade = useTradeStore((s) => s.activeTrade);
  const hasActiveTrade = !!activeTrade;

  const handleReduceQty = useCallback(
    (item: SelectableItem) => {
      if (hasActiveTrade) return;

      if (isRight) {
        reduceReceiveItemQuantity(item);
      } else {
        reduceSendItemQuantity(item);
      }
    },
    [
      isRight,
      reduceSendItemQuantity,
      reduceReceiveItemQuantity,
      hasActiveTrade,
    ],
  );

  const handleIncreaseQty = useCallback(
    (item: SelectableItem) => {
      if (hasActiveTrade) return;

      if (isRight) {
        increaseReceiveItemQuantity(item);
      } else {
        increaseSendItemQuantity(item);
      }
    },
    [
      isRight,
      increaseSendItemQuantity,
      increaseReceiveItemQuantity,
      hasActiveTrade,
    ],
  );

  // The main container that holds all items
  return (
    <div className="h-full w-full overflow-y-auto p-2">
      {items.map((item) => {
        const { typeColor } = getItemCardStylings(
          item.chroma ? "CHROMA" : item.rarity,
        );

        return (
          <div
            key={item.id}
            className="flex items-center p-2.5 rounded-xl bg-white/3 hover:bg-white/5 border border-white/6 mb-2 transition-colors"
          >
            {/* Item Image */}
            <div className="w-10 h-10 bg-[#0a0d15] rounded-lg overflow-hidden flex items-center justify-center border border-white/5">
              {item.image ? (
                <Image
                  alt={item.displayName || "Item"}
                  className="w-full h-full object-cover"
                  height={64}
                  sizes="40px"
                  src={item.image}
                  width={64}
                />
              ) : (
                <div className="w-full h-full bg-linear-to-br from-[#1A1D26] to-[#323951] flex items-center justify-center text-accent">
                  {item.displayName?.charAt(0) || "?"}
                </div>
              )}
            </div>

            {/* Item Details */}
            <div className="ml-2 flex-1 min-w-0">
              <p className="font-medium text-white truncate text-sm">
                {item.displayName || "Unnamed Item"}
              </p>
              <div className="flex items-center text-xs text-gray-400">
                {item.rarity && (
                  <span className={`mr-2 font-medium ${typeColor} text-[10px]`}>
                    {item.chroma ? "CHROMA" : item.rarity}
                  </span>
                )}
                {item.selectedQuantity && item.selectedQuantity > 1 && (
                  <span className="text-white/70 text-[10px]">
                    Qty: {item.selectedQuantity}
                  </span>
                )}
              </div>
            </div>

            {/* Item Price */}
            <div className="text-right ml-2">
              <p
                className={`font-bold text-xs ${isRight ? "text-accent" : "text-emerald-500"}`}
              >
                {!isRight && item.currentPrices?.buyPrice && (
                  <span className="flex items-center gap-1">
                    <CoinIcon />
                    {String(item.currentPrices.buyPrice)}
                  </span>
                )}
                {isRight && item.currentPrices?.sellPrice && (
                  <span className="flex items-center gap-1">
                    <CoinIcon />
                    {String(item.currentPrices.sellPrice)}
                  </span>
                )}
              </p>
            </div>

            {/* Item Actions */}
            <div className="flex items-center gap-1 ml-2">
              <button
                className={`p-1.5 rounded-lg bg-white/5 text-white/40 hover:text-white hover:bg-white/10 transition-colors ${
                  hasActiveTrade ? "opacity-50 cursor-not-allowed" : ""
                }`}
                type="button"
                disabled={hasActiveTrade}
                onClick={(e) => {
                  e.stopPropagation();
                  handleReduceQty(item);
                }}
              >
                <svg
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <title>Decrease quantity</title>
                  <path
                    d="M20 12H4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                  />
                </svg>
              </button>

              <button
                className={`p-1.5 rounded-lg bg-white/5 text-white/40 hover:text-white hover:bg-white/10 transition-colors ${
                  hasActiveTrade ? "opacity-50 cursor-not-allowed" : ""
                }`}
                type="button"
                disabled={hasActiveTrade}
                onClick={(e) => {
                  e.stopPropagation();
                  handleIncreaseQty(item);
                }}
              >
                <svg
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <title>Increase quantity</title>
                  <path
                    d="M12 4v16m8-8H4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                  />
                </svg>
              </button>

              <button
                className={`p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors ${
                  hasActiveTrade ? "opacity-50 cursor-not-allowed" : ""
                }`}
                type="button"
                disabled={hasActiveTrade}
                onClick={(e) => {
                  e.stopPropagation();
                  onItemClick(item);
                }}
              >
                <svg
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <title>Remove item</title>
                  <path
                    d="M6 18L18 6M6 6l12 12"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                  />
                </svg>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
});

interface TabValueProps {
  title: string;
  value: Decimal;
  count: number;
}

const TabValue = memo(function TabValue({
  title,
  value,
  count,
}: TabValueProps) {
  return (
    <div className="flex flex-col items-center">
      <div className="text-inherit font-medium">{title}</div>
      <div className="flex items-center gap-1 text-[10px] font-medium">
        <CoinIcon />
        <span>{value.toFixed(2)}</span>
        <span className="px-1.5 rounded-full text-[8px] bg-black/30 text-white/80 font-semibold">
          {count}
        </span>
      </div>
    </div>
  );
});

interface TooltipContentProps {
  siteBalance: number;
  amountNeeded: Decimal;
  giveItemsValue: Decimal;
  receiveItemsValue: Decimal;
  netTradeValue: Decimal;
  siteBalanceAfterTrade: Decimal;
  onClose?: () => void;
}

const TooltipContent = ({
  siteBalance,
  amountNeeded,
  giveItemsValue,
  receiveItemsValue,
  netTradeValue,
  siteBalanceAfterTrade,
  onClose,
}: TooltipContentProps) => {
  const t = useTranslations();
  const isTradeEligible = amountNeeded.isZero();
  const netValueColor = netTradeValue.isPositive()
    ? "text-green-400"
    : netTradeValue.isNegative()
      ? "text-red-400"
      : "text-gray-400";

  const labelText = useMemo(() => {
    return isTradeEligible
      ? t("PAGES.TRADE.TRADE_CALCULATIONS.BALANCE_AFTER")
      : t("PAGES.TRADE.TRADE_CALCULATIONS.DEPOSIT_NEEDED");
  }, [isTradeEligible, t]);

  return (
    <div className="flex flex-col gap-1.5 p-2 text-xs text-white rounded shadow-lg w-full max-w-xs">
      {/* Items Values */}
      <div className="flex justify-between items-center gap-2">
        <span>{t("PAGES.TRADE.COMMON.YOUR_OFFER")}:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon />
          {giveItemsValue.toFixed(2)}
        </span>
      </div>
      <div className="flex justify-between items-center gap-2">
        <span>{t("PAGES.TRADE.COMMON.YOU_RECEIVE")}:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon />
          {receiveItemsValue.toFixed(2)}
        </span>
      </div>

      {/* Net Trade Value */}
      <div
        className={`flex justify-between items-center gap-2 ${netValueColor}`}
      >
        <span>
          {t("PAGES.TRADE.COMMON.NET_ITEMS_VALUE", {
            abbreviated: String(false),
          })}
          :
        </span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon />
          {/* Show + sign for positive values */}
          {netTradeValue.isPositive() ? "+" : ""}
          {netTradeValue.toFixed(2)}
        </span>
      </div>

      <hr className="border-gray-600 my-1" />

      {/* Balance Info */}
      <div className="flex justify-between items-center gap-2">
        <span>{t("PAGES.TRADE.TRADE_CALCULATIONS.CURRENT_BALANCE")}:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon />
          {siteBalance.toFixed(2)}
        </span>
      </div>

      {/* Outcome */}
      {isTradeEligible ? (
        <div className="flex justify-between items-center gap-2 text-green-400">
          <span>{labelText}:</span>
          <span className="font-semibold flex items-center gap-1">
            <CoinIcon />
            {siteBalanceAfterTrade.toFixed(2)}
          </span>
        </div>
      ) : (
        <div className="flex justify-between items-center gap-2 text-red-400">
          <span>{t("PAGES.TRADE.TRADE_CALCULATIONS.DEPOSIT_NEEDED")}:</span>
          <span className="font-semibold flex items-center gap-1">
            <CoinIcon />
            {amountNeeded.toFixed(2)}
          </span>
        </div>
      )}

      {onClose && (
        <Button
          className="w-full mt-2 bg-btn-grad text-white rounded-md"
          size="sm"
          onPress={onClose}
        >
          {t("COMMON.CLOSE")}
        </Button>
      )}
    </div>
  );
};

const CartModal = function CartModal({
  isOpen,
  onClose,
  onStartTrade,
  cancelCooldownRemainingSeconds,
  cancelCooldownInitialSeconds,
}: CartModalProps) {
  const selectedSendItems = useCartStore((s) => s.selectedSendItems);
  const selectedReceiveItems = useCartStore((s) => s.selectedReceiveItems);
  const removeItemFromSelectedSendItems = useCartStore(
    (s) => s.removeItemFromSelectedSendItems,
  );
  const removeItemFromSelectedReceiveItems = useCartStore(
    (s) => s.removeItemFromSelectedReceiveItems,
  );
  const clearSelectedSendItems = useCartStore((s) => s.clearSelectedSendItems);
  const clearSelectedReceiveItems = useCartStore(
    (s) => s.clearSelectedReceiveItems,
  );
  const mobileCartTab = useCartStore((s) => s.mobileCartTab);
  const setMobileCartTab = useCartStore((s) => s.setMobileCartTab);

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const activeTrade = useTradeStore((s) => s.activeTrade);
  const t = useTranslations();
  const hasActiveTrade = !!activeTrade;
  const hasItems =
    selectedSendItems.length > 0 || selectedReceiveItems.length > 0;

  const {
    siteBalance,
    giveItemsValue,
    receiveItemsValue,
    netTradeValue,
    siteBalanceAfterTrade,
    amountNeeded,
  } = useTradeCalculations();

  const isTradeEligible = useMemo(() => amountNeeded.isZero(), [amountNeeded]);
  const displayValue = useMemo(() => {
    return isTradeEligible ? siteBalanceAfterTrade : amountNeeded;
  }, [isTradeEligible, siteBalanceAfterTrade, amountNeeded]);

  const labelText = useMemo(() => {
    return isTradeEligible
      ? t("PAGES.TRADE.TRADE_CALCULATIONS.AFTER_TRADE")
      : t("PAGES.TRADE.TRADE_CALCULATIONS.DEPOSIT_NEEDED");
  }, [isTradeEligible, t]);

  const [selectedTab, setSelectedTab] = useState<MobileCartTab>(mobileCartTab);

  useEffect(() => {
    if (isOpen) {
      setSelectedTab(mobileCartTab);
    }
  }, [isOpen, mobileCartTab]);

  const yourOfferTabTitle = useMemo(
    () => (
      <TabValue
        count={selectedSendItems.length}
        title={t("PAGES.TRADE.COMMON.YOUR_OFFER")}
        value={giveItemsValue}
      />
    ),
    [giveItemsValue, selectedSendItems.length, t],
  );

  const youReceiveTabTitle = useMemo(
    () => (
      <TabValue
        count={selectedReceiveItems.length}
        title={t("PAGES.TRADE.COMMON.YOU_RECEIVE")}
        value={receiveItemsValue}
      />
    ),
    [receiveItemsValue, selectedReceiveItems.length, t],
  );

  const clearSelectedItems = useCallback(() => {
    if (hasActiveTrade) return;

    if (selectedTab === "you-offer") {
      clearSelectedSendItems();
    } else if (selectedTab === "you-receive") {
      clearSelectedReceiveItems();
    }
  }, [
    selectedTab,
    clearSelectedSendItems,
    clearSelectedReceiveItems,
    hasActiveTrade,
  ]);

  const modalClassName = "bg-[#06080D]";

  const [showDetailsModal, setShowDetailsModal] = useState(false);

  // UI enhancement for tab switching without animations
  const handleTabClick = useCallback(
    (tab: MobileCartTab) => {
      if (tab !== selectedTab) {
        setSelectedTab(tab);
      }
      setMobileCartTab(tab);
    },
    [selectedTab, setMobileCartTab],
  );

  const isDisabled = useMemo(() => {
    return !isAuthenticated;
  }, [isAuthenticated]);
  const isCooldownActive = cancelCooldownRemainingSeconds != null;

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        isDismissable={false}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            onClose();
          }
        }}
        variant="transparent"
      >
        <Modal.Container size="full">
          <Modal.Dialog
            className={cn(
              modalClassName,
              "relative h-full w-full bg-[#06080D]",
            )}
          >
            <Modal.Header className="px-4 pt-4 pb-2">
              <div className="flex justify-between items-center">
                <Modal.Heading className="text-white/90 font-semibold">
                  {t("PAGES.TRADE.COMMON.CART")}
                </Modal.Heading>
                {hasItems && (
                  <div className="flex items-center gap-2 ml-4">
                    <div
                      className={`text-xs px-2.5 py-1 rounded-lg flex items-center gap-1 border ${
                        netTradeValue.isPositive()
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                          : netTradeValue.isZero()
                            ? "bg-white/5 border-white/10 text-white/60"
                            : "bg-red-500/10 border-red-500/20 text-red-400"
                      }`}
                    >
                      <span className="text-white/60 mr-0.5 text-[10px] uppercase tracking-wider">
                        {t("PAGES.TRADE.COMMON.NET_ITEMS_VALUE", {
                          abbreviated: String(true),
                        })}
                      </span>
                      <CoinIcon className="w-3 h-3" />
                      <span className="font-semibold">
                        {netTradeValue.isPositive() ? "+" : ""}
                        {netTradeValue.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              <Modal.CloseTrigger className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
            </Modal.Header>
            <Modal.Body className="h-full w-full flex flex-col px-4 pb-4">
              <div className="grow flex flex-col overflow-hidden">
                <div
                  className="w-full min-h-8 flex rounded-xl p-1 mb-1 border border-white/6"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(14,17,27,0.9) 0%, rgba(10,13,20,0.95) 100%)",
                  }}
                >
                  <button
                    aria-selected={selectedTab === "you-offer"}
                    className={`flex-1 h-full min-h-7 p-1 rounded-lg relative transition-colors ${
                      selectedTab === "you-offer"
                        ? "text-white"
                        : "text-white/60"
                    }`}
                    role="tab"
                    type="button"
                    onClick={() => handleTabClick("you-offer")}
                  >
                    {selectedTab === "you-offer" && (
                      <div
                        className="absolute inset-0 rounded-lg z-0"
                        style={{
                          background:
                            "linear-gradient(135deg, #D31027 0%, #EA384D 100%)",
                          boxShadow: "0 4px 15px rgba(211,16,39,0.3)",
                        }}
                      />
                    )}
                    <div className="relative z-1 text-[10px] font-medium leading-tight">
                      {yourOfferTabTitle}
                    </div>
                  </button>
                  <button
                    aria-selected={selectedTab === "you-receive"}
                    className={`flex-1 h-full min-h-7 p-1 rounded-lg relative transition-colors ${
                      selectedTab === "you-receive"
                        ? "text-white"
                        : "text-white/60"
                    }`}
                    role="tab"
                    type="button"
                    onClick={() => handleTabClick("you-receive")}
                  >
                    {selectedTab === "you-receive" && (
                      <div
                        className="absolute inset-0 rounded-lg z-0"
                        style={{
                          background:
                            "linear-gradient(135deg, #D31027 0%, #EA384D 100%)",
                          boxShadow: "0 4px 15px rgba(211,16,39,0.3)",
                        }}
                      />
                    )}
                    <div className="relative z-1 text-[10px] font-medium leading-tight">
                      {youReceiveTabTitle}
                    </div>
                  </button>
                </div>

                <div className="grow overflow-auto p-0">
                  <div
                    className={`h-full ${selectedTab === "you-offer" ? "block" : "hidden"}`}
                    role="tabpanel"
                  >
                    {selectedSendItems.length > 0 ? (
                      <ItemGrid
                        isRight={false}
                        items={selectedSendItems}
                        onItemClick={removeItemFromSelectedSendItems}
                      />
                    ) : (
                      <EmptyState
                        message={t("PAGES.TRADE.SEND_TRADE.MOBILE_EMPTY_STATE")}
                      />
                    )}
                  </div>
                  <div
                    className={`h-full ${selectedTab === "you-receive" ? "block" : "hidden"}`}
                    role="tabpanel"
                  >
                    {selectedReceiveItems.length > 0 ? (
                      <ItemGrid
                        isRight={true}
                        items={selectedReceiveItems}
                        onItemClick={removeItemFromSelectedReceiveItems}
                      />
                    ) : (
                      <EmptyState
                        message={t(
                          "PAGES.TRADE.RECEIVE_TRADE.MOBILE_EMPTY_STATE",
                        )}
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="h-px bg-linear-to-r from-transparent via-white/8 to-transparent my-1" />

              {hasItems && (
                <button
                  className="mb-2 flex h-[60px] w-full cursor-pointer items-center justify-between rounded-[12px] border border-white/5 bg-grad-1 px-[15px] py-2.5 shadow-custom relative overflow-hidden"
                  type="button"
                  onClick={() => setShowDetailsModal(true)}
                >
                  <div className="flex-col justify-start items-start inline-flex gap-0.5">
                    <div className="flex items-center gap-2">
                      <div className="text-white text-[15px] leading-4 font-bold flex text-center gap-2">
                        <AnimatedNumber
                          className="flex gap-2"
                          prefix={<CoinIcon />}
                          value={displayValue.toNumber()}
                        />
                      </div>
                    </div>
                    <div className="justify-center items-center gap-1.5 inline-flex">
                      <p className="text-white text-xs leading-3 font-medium">
                        {labelText}
                      </p>
                      <PiHandTapDuotone className="text-blue-300" size={14} />
                    </div>
                  </div>
                  <Image
                    alt="Trade value details"
                    height={40}
                    src={Logo3D}
                    width={40}
                  />
                </button>
              )}

              {hasItems && (
                <Modal>
                  <Modal.Backdrop
                    isOpen={showDetailsModal}
                    onOpenChange={setShowDetailsModal}
                    variant="opaque"
                  >
                    <Modal.Container placement="center" size="xs">
                      <Modal.Dialog className="relative rounded-[14px] border border-white/6 bg-[#0e111b]/95 shadow-xl">
                        <Modal.CloseTrigger className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
                        <Modal.Body className="p-4">
                          <TooltipContent
                            amountNeeded={amountNeeded}
                            giveItemsValue={giveItemsValue}
                            netTradeValue={netTradeValue}
                            receiveItemsValue={receiveItemsValue}
                            siteBalance={siteBalance}
                            siteBalanceAfterTrade={siteBalanceAfterTrade}
                            onClose={() => setShowDetailsModal(false)}
                          />
                        </Modal.Body>
                      </Modal.Dialog>
                    </Modal.Container>
                  </Modal.Backdrop>
                </Modal>
              )}

              <div className="w-full grid grid-cols-3 gap-1.5">
                <button
                  className={`w-full py-3 bg-white/5 border border-white/8 flex justify-center items-center gap-1.5 text-white/70 rounded-[12px] hover:bg-white/8 transition-colors text-sm font-medium ${
                    hasActiveTrade ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                  type="button"
                  onClick={clearSelectedItems}
                >
                  <TrashIcon size={16} weight="duotone" />
                  {t("PAGES.TRADE.COMMON.CLEAR_CART")}
                </button>
                <button
                  className={cn(
                    "w-full py-3 flex justify-center items-center gap-1.5 text-white col-span-2 rounded-[12px] text-sm font-semibold border border-white/10 transition-all",
                    isAuthenticated
                      ? "bg-linear-to-r from-[#D31027] to-[#EA384D] hover:shadow-[0_8px_30px_rgba(211,16,39,0.3)]"
                      : "bg-white/10",
                    (isDisabled || isCooldownActive) &&
                      "opacity-50 cursor-not-allowed",
                  )}
                  disabled={isDisabled || isCooldownActive}
                  type="button"
                  onClick={() => {
                    if (isCooldownActive) return;
                    onClose();
                    onStartTrade();
                  }}
                >
                  {isCooldownActive ? (
                    <>
                      <CooldownCircle
                        seconds={cancelCooldownRemainingSeconds ?? 0}
                        size={28}
                        strokeWidth={3}
                        totalSeconds={
                          cancelCooldownInitialSeconds ??
                          cancelCooldownRemainingSeconds ??
                          1
                        }
                        valueClassName="text-[8px]"
                      />
                      <span className="hidden min-[360px]:inline text-white/90">
                        {t("COMMON.START_TRADE")}
                      </span>
                    </>
                  ) : (
                    <>
                      <SwapIcon size={18} weight="duotone" />
                      {t("COMMON.START_TRADE")}
                    </>
                  )}
                </button>
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};

export default CartModal;
