import { Modal } from "@heroui/react";
import { useTradeCalculations } from "@web/src/hooks/trade/useTradeCalculations";
import type { SelectableItem } from "@web/src/stores/cart";
import { useTradeStore } from "@web/src/stores/trade";
import { getItemCardStylings } from "@web/src/utils/itemStyles";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  IoArrowDown,
  IoArrowUp,
  IoChevronDown,
  IoChevronUp,
} from "react-icons/io5";
import CoinIcon from "../../ui/icons/CoinIcon";

interface ViewTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  sendItems: SelectableItem[];
  receiveItems: SelectableItem[];
}

const ViewTradeModal = ({
  isOpen,
  onClose,
  sendItems,
  receiveItems,
}: ViewTradeModalProps) => {
  const { activeTrade } = useTradeStore();
  const [showSendItems, setShowSendItems] = useState(false);
  const [showReceiveItems, setShowReceiveItems] = useState(false);
  const t = useTranslations();

  const {
    siteBalance,
    giveItemsValue,
    receiveItemsValue,
    netTradeValue,
    siteBalanceAfterTrade,
    amountNeeded,
  } = useTradeCalculations();

  useEffect(() => {
    if (!activeTrade) {
      onClose();
    }
  }, [activeTrade, onClose]);

  // Sort items by value for preview
  const sortedSendItems = [...sendItems].sort((a, b) => {
    const aValue = Number(a.currentPrices?.buyPrice || 0);
    const bValue = Number(b.currentPrices?.buyPrice || 0);
    return bValue - aValue;
  });

  const sortedReceiveItems = [...receiveItems].sort((a, b) => {
    const aValue = Number(a.currentPrices?.sellPrice || 0);
    const bValue = Number(b.currentPrices?.sellPrice || 0);
    return bValue - aValue;
  });

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
        variant="opaque"
      >
        <Modal.Container placement="center" scroll="inside" size="md">
          <Modal.Dialog className="relative mx-auto w-full max-w-md overflow-hidden rounded-[14px] border border-[#EA384D]/20 bg-[#0C0E15] text-white shadow-2xl">
            <Modal.Header className="flex items-center justify-between border-b border-[#323951] px-6 py-4">
              <h3 className="flex items-center gap-2 text-xl font-bold text-white">
                {t("PAGES.TRADE.VIEW_TRADE.TITLE")}
              </h3>
              <Modal.CloseTrigger className="shrink-0 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/60 transition-colors hover:bg-[#1A1D26] hover:text-white" />
            </Modal.Header>

            <Modal.Body className="w-full overflow-x-hidden px-0 pb-2">
              {/* Main Stats Card */}
              <div className="bg-linear-to-r from-[#161A26]/90 to-[#1A1D26]/80 px-4 py-4 border-b border-[#323951]/50">
                <div className="flex justify-between items-center mb-4">
                  <div className="flex flex-col">
                    <span className="text-xs text-gray-400">
                      {t("PAGES.TRADE.TRADE_CALCULATIONS.CURRENT_BALANCE")}
                    </span>
                    <div className="flex items-center mt-1 gap-1">
                      <CoinIcon />
                      <span className="font-medium">{String(siteBalance)}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end">
                    <span className="text-xs text-gray-400">
                      {t("PAGES.TRADE.TRADE_CALCULATIONS.AFTER_TRADE")}
                    </span>
                    <div className="flex items-center mt-1 gap-1">
                      <CoinIcon />
                      <span
                        className={`font-medium ${
                          Number(siteBalanceAfterTrade) >= Number(siteBalance)
                            ? "text-emerald-500"
                            : "text-white"
                        }`}
                      >
                        {String(siteBalanceAfterTrade)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 bg-[#0C0E15]/50 rounded-lg p-3 gap-2">
                  <div className="flex flex-col items-center">
                    <span className="text-xs text-emerald-500 font-medium">
                      {t("PAGES.TRADE.COMMON.SEND")}
                    </span>
                    <div className="flex items-center mt-1">
                      <CoinIcon />
                      <span className="ml-1">{String(giveItemsValue)}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-center border-x border-[#323951]">
                    <span className="text-xs text-white font-medium">
                      {t("PAGES.TRADE.COMMON.NET_ITEMS_VALUE", {
                        abbreviated: String(false),
                      })}
                    </span>
                    <div className="flex items-center mt-1">
                      <CoinIcon />
                      <span className="ml-1 font-bold">
                        {String(netTradeValue)}
                      </span>
                      {Number(netTradeValue) >= 0 ? (
                        <IoArrowUp
                          className="text-emerald-500 ml-0.5"
                          size={14}
                        />
                      ) : (
                        <IoArrowDown
                          className="text-[#EA384D] ml-0.5"
                          size={14}
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="text-xs text-[#EA384D] font-medium">
                      {t("PAGES.TRADE.COMMON.RECEIVE")}
                    </span>
                    <div className="flex items-center mt-1">
                      <CoinIcon />
                      <span className="ml-1">{String(receiveItemsValue)}</span>
                    </div>
                  </div>
                </div>

                {Number(amountNeeded) > 0 && (
                  <div className="mt-3 px-3 py-2 bg-[#EA384D]/10 border border-[#EA384D]/20 rounded-md flex items-center justify-between">
                    <span className="text-sm text-[#EA384D]">
                      {t(
                        "PAGES.TRADE.TRADE_CALCULATIONS.ADDITIONAL_COINS_NEEDED",
                      )}
                    </span>
                    <div className="flex items-center">
                      <CoinIcon />
                      <span className="ml-1 text-white font-medium">
                        {String(amountNeeded)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Items Sections */}
              <div className="px-4 py-3">
                {/* Send Items Section */}
                <div className="mb-3 bg-[#161A26]/50 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    className="flex items-center justify-between p-2 border-b border-[#323951]/50 cursor-pointer"
                    onClick={() => setShowSendItems(!showSendItems)}
                  >
                    <div className="flex items-center">
                      <h4 className="text-emerald-500 font-medium text-sm">
                        {t("PAGES.TRADE.COMMON.YOU_PROVIDE").toUpperCase()}
                      </h4>
                      <span className="ml-2 text-xs text-gray-400 px-1.5 py-0.5 rounded-full bg-[#0C0E15]/70">
                        {t("COMMON.ITEM", {
                          count: sendItems.reduce(
                            (acc, item) => acc + item.selectedQuantity,
                            0,
                          ),
                        })}
                      </span>
                    </div>
                    {showSendItems ? (
                      <IoChevronUp className="text-gray-400" />
                    ) : (
                      <IoChevronDown className="text-gray-400" />
                    )}
                  </button>

                  {!showSendItems ? (
                    <div className="p-2 flex overflow-x-auto gap-2 scrollbar-hide">
                      {sortedSendItems.length > 0 ? (
                        sortedSendItems
                          .slice(0, 5)
                          .map((item) => (
                            <ItemPreview
                              key={`send-preview-${item.id}`}
                              item={item}
                            />
                          ))
                      ) : (
                        <div className="text-center py-2 text-gray-400 italic text-xs w-full">
                          {t("PAGES.TRADE.VIEW_TRADE.NO_ITEMS_SELECTED")}
                        </div>
                      )}
                      {sortedSendItems.length > 5 && (
                        <div className="min-w-10 flex items-center justify-center text-gray-400 font-medium rounded-md bg-[#0C0E15]/70">
                          +{sortedSendItems.length - 5}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="max-h-[200px] overflow-y-auto p-2 space-y-2">
                      {sortedSendItems.length > 0 ? (
                        sortedSendItems.map((item) => (
                          <TradeItemCard
                            key={`send-${item.id}`}
                            item={item}
                            type="send"
                          />
                        ))
                      ) : (
                        <div className="text-center py-4 text-gray-400 italic">
                          {t("PAGES.TRADE.VIEW_TRADE.NO_ITEMS_SELECTED")}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Receive Items Section */}
                <div className="mb-3 bg-[#161A26]/50 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    className="flex items-center justify-between p-2 border-b border-[#323951]/50 cursor-pointer"
                    onClick={() => setShowReceiveItems(!showReceiveItems)}
                  >
                    <div className="flex items-center">
                      <h4 className="text-[#EA384D] font-medium text-sm">
                        {t("PAGES.TRADE.COMMON.YOU_RECEIVE").toUpperCase()}
                      </h4>
                      <span className="ml-2 text-xs text-gray-400 px-1.5 py-0.5 rounded-full bg-[#0C0E15]/70">
                        {t("COMMON.ITEM", {
                          count: receiveItems.reduce(
                            (acc, item) => acc + item.selectedQuantity,
                            0,
                          ),
                        })}
                      </span>
                    </div>
                    {showReceiveItems ? (
                      <IoChevronUp className="text-gray-400" />
                    ) : (
                      <IoChevronDown className="text-gray-400" />
                    )}
                  </button>

                  {!showReceiveItems ? (
                    <div className="p-2 flex overflow-x-auto gap-2 scrollbar-hide">
                      {sortedReceiveItems.length > 0 ? (
                        sortedReceiveItems
                          .slice(0, 5)
                          .map((item) => (
                            <ItemPreview
                              key={`receive-preview-${item.id}`}
                              item={item}
                            />
                          ))
                      ) : (
                        <div className="text-center py-2 text-gray-400 italic text-xs w-full">
                          {t("PAGES.TRADE.VIEW_TRADE.NO_ITEMS_SELECTED")}
                        </div>
                      )}
                      {sortedReceiveItems.length > 5 && (
                        <div className="min-w-10 flex items-center justify-center text-gray-400 font-medium rounded-md bg-[#0C0E15]/70">
                          +{sortedReceiveItems.length - 5}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="max-h-[200px] overflow-y-auto p-2 space-y-2">
                      {sortedReceiveItems.length > 0 ? (
                        sortedReceiveItems.map((item) => (
                          <TradeItemCard
                            key={`receive-${item.id}`}
                            item={item}
                            type="receive"
                          />
                        ))
                      ) : (
                        <div className="text-center py-4 text-gray-400 italic">
                          {t("PAGES.TRADE.VIEW_TRADE.NO_ITEMS_SELECTED")}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Trade Info */}
                <div className="text-xs text-gray-400 text-center p-1">
                  {t(
                    "PAGES.TRADE.VIEW_TRADE.CLICK_ON_SECTION_TO_VIEW_ALL_ITEMS",
                  )}
                </div>
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};

// Compact preview for items
const ItemPreview = ({ item }: { item: SelectableItem }) => {
  const t = useTranslations();
  const { typeColor } = getItemCardStylings(
    item.chroma ? "CHROMA" : item.rarity,
  );

  return (
    <div className="min-w-10 w-10 h-10 bg-[#0C0E15] rounded-md overflow-hidden flex flex-col items-center justify-center relative">
      {item.image ? (
        <Image
          unoptimized
          alt={item.displayName || t("PAGES.TRADE.VIEW_TRADE.ITEM_ALT")}
          className="w-full h-full object-cover"
          height={64}
          src={item.image}
          width={64}
        />
      ) : (
        <div className="w-full h-full bg-linear-to-br from-[#1A1D26] to-[#323951] flex items-center justify-center text-[#EA384D] text-xs">
          {item.displayName?.charAt(0) || "?"}
        </div>
      )}
      {item.selectedQuantity && item.selectedQuantity > 1 && (
        <span className="absolute bottom-0 right-0 bg-[#0C0E15]/80 text-[10px] px-1 rounded-tl text-white">
          {item.selectedQuantity}
        </span>
      )}
      <div className={`absolute w-full h-1 bottom-0 ${typeColor}`} />
    </div>
  );
};

interface TradeItemCardProps {
  item: SelectableItem;
  type: "send" | "receive";
}

const TradeItemCard = ({ item, type }: TradeItemCardProps) => {
  const t = useTranslations();
  // Helper function to get color class based on rarity
  const { typeColor } = getItemCardStylings(
    item.chroma ? "CHROMA" : item.rarity,
  );

  return (
    <div className="flex items-center p-2 rounded-lg bg-[#1A1D26]/80 hover:bg-[#1A1D26] border border-[#323951]/50 transition-all">
      {/* Item Image */}
      <div className="w-10 h-10 bg-[#0C0E15] rounded-md overflow-hidden flex items-center justify-center">
        {item.image ? (
          <Image
            unoptimized
            alt={item.displayName || t("PAGES.TRADE.VIEW_TRADE.ITEM_ALT")}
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
          {item.displayName || t("PAGES.TRADE.VIEW_TRADE.UNNAMED_ITEM")}
        </p>
        <div className="flex items-center text-xs text-gray-400">
          {item.rarity && (
            <span className={`mr-2 font-medium ${typeColor} text-[10px]`}>
              {item.chroma ? "CHROMA" : item.rarity}
            </span>
          )}
          {item.selectedQuantity && item.selectedQuantity > 1 && (
            <span className="text-white/70 text-[10px]">
              {t("PAGES.TRADE.VIEW_TRADE.QTY")}: {item.selectedQuantity}
            </span>
          )}
        </div>
      </div>

      {/* Item Price */}
      <div className="text-right ml-2">
        <p
          className={`font-bold text-xs ${type === "send" ? "text-emerald-500" : "text-[#EA384D]"}`}
        >
          {type === "send" && item.currentPrices?.buyPrice && (
            <span className="flex items-center gap-1">
              <CoinIcon />
              {String(item.currentPrices.buyPrice)}
            </span>
          )}
          {type === "receive" && item.currentPrices?.sellPrice && (
            <span className="flex items-center gap-1">
              <CoinIcon />
              {String(item.currentPrices.sellPrice)}
            </span>
          )}
        </p>
      </div>
    </div>
  );
};

export default ViewTradeModal;
