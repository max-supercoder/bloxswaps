import { Button, cn, Modal, ModalBody, ModalContent, ModalHeader } from "@heroui/react";
import { SwapIcon, TrashIcon } from "@phosphor-icons/react";
import Logo3D from "@web/public/images/tradeArrows.png";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CooldownCircle from "@web/src/components/trade/CooldownCircle";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useTradeCalculations } from "@web/src/hooks/trade/useTradeCalculations";
import { useAuthStore } from "@web/src/stores/auth";
import { type MobileCartTab, type SelectableItem, useCartStore } from "@web/src/stores/cart";
import { useTradeStore } from "@web/src/stores/trade";
import { getItemCardStylings } from "@web/src/utils/itemStyles";
import type Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { FaBoxOpen } from "react-icons/fa";
import { PiHandTapDuotone } from "react-icons/pi";

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenChange: () => void;
  onStartTrade: () => void;
  cancelCooldownRemainingSeconds: number | null;
  cancelCooldownInitialSeconds: number | null;
}

const EmptyState = memo(function EmptyState({ message }: { message: string }) {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center space-y-2">
      <div>
        <FaBoxOpen className="text-6xl text-gray-400" />
      </div>
      <p className="text-white text-xl font-semibold leading-tight text-center">{message}</p>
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
  const {
    reduceSendItemQuantity,
    reduceReceiveItemQuantity,
    increaseSendItemQuantity,
    increaseReceiveItemQuantity,
  } = useCartStore();

  const { activeTrade } = useTradeStore();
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
    [isRight, reduceSendItemQuantity, reduceReceiveItemQuantity, hasActiveTrade],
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
    [isRight, increaseSendItemQuantity, increaseReceiveItemQuantity, hasActiveTrade],
  );

  // The main container that holds all items
  return (
    <div className="h-full w-full overflow-y-auto p-2">
      {items.map((item) => {
        const { typeColor } = getItemCardStylings(item.chroma ? "CHROMA" : item.rarity);

        return (
          <div
            key={item.id}
            className="flex items-center p-2 rounded-lg bg-[#1A1D26]/80 hover:bg-[#1A1D26] border border-[#323951]/50 mb-2"
          >
            {/* Item Image */}
            <div className="w-10 h-10 bg-[#0C0E15] rounded-md overflow-hidden flex items-center justify-center">
              {item.image ? (
                <Image
                  alt={item.displayName || "Item"}
                  className="w-full h-full object-cover"
                  height={64}
                  src={item.image}
                  width={64}
                />
              ) : (
                <div className="w-full h-full bg-linear-to-br from-[#1A1D26] to-[#323951] flex items-center justify-center text-[#EA384D]">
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
                  <span className="text-white/70 text-[10px]">Qty: {item.selectedQuantity}</span>
                )}
              </div>
            </div>

            {/* Item Price */}
            <div className="text-right ml-2">
              <p className={`font-bold text-xs ${isRight ? "text-[#EA384D]" : "text-emerald-500"}`}>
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
                className={`p-1 rounded-full bg-[#0C0E15] text-gray-400 hover:text-white hover:bg-[#323951] ${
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
                  <path d="M20 12H4" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
                </svg>
              </button>

              <button
                className={`p-1 rounded-full bg-[#0C0E15] text-gray-400 hover:text-white hover:bg-[#323951] ${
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
                className={`p-1 rounded-full bg-[#0C0E15] text-red-400 hover:text-red-500 hover:bg-[#323951] ${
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

const TabValue = memo(function TabValue({ title, value, count }: TabValueProps) {
  return (
    <div className="flex flex-col items-center">
      <div className="text-inherit">{title}</div>
      <div className="flex items-center gap-1 text-[10px] font-medium">
        <CoinIcon />
        <span>{value.toFixed(2)}</span>
        <span className="px-1 rounded-full text-[8px] bg-gray-700 text-white">{count}</span>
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
      <div className={`flex justify-between items-center gap-2 ${netValueColor}`}>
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
        <span>Current Balance:</span>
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
  onOpenChange,
  onStartTrade,
  cancelCooldownRemainingSeconds,
  cancelCooldownInitialSeconds,
}: CartModalProps) {
  const {
    selectedSendItems,
    selectedReceiveItems,
    removeItemFromSelectedSendItems,
    removeItemFromSelectedReceiveItems,
    clearSelectedSendItems,
    clearSelectedReceiveItems,
    mobileCartTab,
    setMobileCartTab,
  } = useCartStore();

  const { isAuthenticated } = useAuthStore();
  const { activeTrade } = useTradeStore();
  const t = useTranslations();
  const hasActiveTrade = !!activeTrade;
  const hasItems = selectedSendItems.length > 0 || selectedReceiveItems.length > 0;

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
  }, [selectedTab, clearSelectedSendItems, clearSelectedReceiveItems, hasActiveTrade]);

  const modalClassNames = useMemo(
    () => ({
      closeButton: "right-2 top-2 h-10 w-10 text-3xl",
      base: "bg-dark/50",
    }),
    [],
  );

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
    <Modal
      backdrop="transparent"
      classNames={modalClassNames}
      isDismissable={false}
      isOpen={isOpen}
      size="full"
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="h-full w-full bg-dark">
        <ModalHeader>
          <div className="flex justify-between items-center">
            <span>{t("PAGES.TRADE.COMMON.CART")}</span>
            {hasItems && (
              <div className="flex items-center gap-2 ml-4">
                <div
                  className={`text-xs px-2 py-1 rounded-full flex items-center gap-1 ${
                    netTradeValue.isPositive()
                      ? "bg-green-900/50 text-green-400"
                      : netTradeValue.isZero()
                        ? "bg-gray-700 text-gray-300"
                        : "bg-red-900/50 text-red-400"
                  }`}
                >
                  <span className="text-gray-400 mr-0.5">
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
        </ModalHeader>
        <ModalBody className="h-full w-full flex flex-col">
          <div className="grow flex flex-col overflow-hidden">
            <div className="w-full min-h-7 flex bg-inputColor rounded-md mb-1">
              <button
                className={`flex-1 h-full min-h-7 p-1 rounded relative ${
                  selectedTab === "you-offer" ? "text-white" : "text-[#636F9B]"
                }`}
                type="button"
                onClick={() => handleTabClick("you-offer")}
              >
                {selectedTab === "you-offer" && (
                  <div className="absolute inset-0 bg-btn-grad rounded z-0" />
                )}
                <div className="relative z-10 text-[10px] font-medium leading-tight">
                  {yourOfferTabTitle}
                </div>
              </button>
              <button
                className={`flex-1 h-full min-h-7 p-1 rounded relative ${
                  selectedTab === "you-receive" ? "text-white" : "text-[#636F9B]"
                }`}
                type="button"
                onClick={() => handleTabClick("you-receive")}
              >
                {selectedTab === "you-receive" && (
                  <div className="absolute inset-0 bg-btn-grad rounded z-0" />
                )}
                <div className="relative z-10 text-[10px] font-medium leading-tight">
                  {youReceiveTabTitle}
                </div>
              </button>
            </div>

            <div className="grow overflow-auto p-0">
              <div className={`h-full ${selectedTab === "you-offer" ? "block" : "hidden"}`}>
                {selectedSendItems.length > 0 ? (
                  <ItemGrid
                    isRight={false}
                    items={selectedSendItems}
                    onItemClick={removeItemFromSelectedSendItems}
                  />
                ) : (
                  <EmptyState message={t("PAGES.TRADE.SEND_TRADE.MOBILE_EMPTY_STATE")} />
                )}
              </div>
              <div className={`h-full ${selectedTab === "you-receive" ? "block" : "hidden"}`}>
                {selectedReceiveItems.length > 0 ? (
                  <ItemGrid
                    isRight={true}
                    items={selectedReceiveItems}
                    onItemClick={removeItemFromSelectedReceiveItems}
                  />
                ) : (
                  <EmptyState message={t("PAGES.TRADE.RECEIVE_TRADE.MOBILE_EMPTY_STATE")} />
                )}
              </div>
            </div>
          </div>

          <div className="h-px bg-gray-800 my-1" />

          {hasItems && (
            <button
              className="w-full h-[60px] px-[15px] py-2.5 bg-grad-1 shadow-custom rounded-md mb-2 justify-between items-center flex cursor-pointer relative overflow-hidden"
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
                  <p className="text-white text-xs leading-3 font-medium">{labelText}</p>
                  <PiHandTapDuotone className="text-blue-300" size={14} />
                </div>
              </div>
              <Image alt="logo-3d" height={40} src={Logo3D} width={40} />
            </button>
          )}

          {hasItems && (
            <Modal
              backdrop="opaque"
              classNames={{
                base: "bg-dark/80 rounded-lg",
                body: "p-4",
              }}
              isOpen={showDetailsModal}
              placement="center"
              size="xs"
              onOpenChange={() => setShowDetailsModal(false)}
            >
              <ModalContent className="py-3">
                <ModalBody>
                  <TooltipContent
                    amountNeeded={amountNeeded}
                    giveItemsValue={giveItemsValue}
                    netTradeValue={netTradeValue}
                    receiveItemsValue={receiveItemsValue}
                    siteBalance={siteBalance}
                    siteBalanceAfterTrade={siteBalanceAfterTrade}
                    onClose={() => setShowDetailsModal(false)}
                  />
                </ModalBody>
              </ModalContent>
            </Modal>
          )}

          <div className="w-full grid grid-cols-3 gap-1">
            <button
              className={`w-full py-3 bg-btn-grad saturate-0 flex justify-center items-center gap-1 text-white rounded-md ${
                hasActiveTrade ? "opacity-50 cursor-not-allowed" : ""
              }`}
              type="button"
              onClick={clearSelectedItems}
            >
              <TrashIcon size={18} weight="duotone" />
              {t("PAGES.TRADE.COMMON.CLEAR_CART")}
            </button>
            <button
              className={cn(
                "w-full py-3 bg-btn-grad flex justify-center items-center gap-1 text-white col-span-2 rounded-md",
                isAuthenticated ? "bg-btn-grad" : "bg-gray-500",
                (isDisabled || isCooldownActive) && "opacity-50 cursor-not-allowed",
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
                    totalSeconds={cancelCooldownInitialSeconds ?? cancelCooldownRemainingSeconds ?? 1}
                    valueClassName="text-[8px]"
                  />
                  <span className="hidden min-[360px]:inline text-white/90">{t("COMMON.START_TRADE")}</span>
                </>
              ) : (
                <>
                  <SwapIcon size={18} weight="duotone" />
                  {t("COMMON.START_TRADE")}
                </>
              )}
            </button>
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default CartModal;
