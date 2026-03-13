import {
  Button,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@heroui/react";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { type SelectableItem, useCartStore } from "@web/src/stores/cart";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

type CartSide = "send" | "receive";

const getItemPrice = (item: SelectableItem, side: CartSide): number => {
  const price =
    side === "send"
      ? item.currentPrices?.buyPrice
      : item.currentPrices?.sellPrice;
  return Number(price ?? 0);
};

const CartReplacementModal = () => {
  const replacementPrompt = useCartStore((state) => state.replacementPrompt);
  const selectedSendItems = useCartStore((state) => state.selectedSendItems);
  const selectedReceiveItems = useCartStore(
    (state) => state.selectedReceiveItems,
  );
  const replaceItem = useCartStore((state) => state.replaceItem);
  const closeReplacementPrompt = useCartStore(
    (state) => state.closeReplacementPrompt,
  );

  const tCartLimit = useTranslations("PAGES.TRADE.CART_LIMIT_MODAL");
  const tCommon = useTranslations("COMMON");
  const tTradeCommon = useTranslations("PAGES.TRADE.COMMON");
  const tViewTrade = useTranslations("PAGES.TRADE.VIEW_TRADE");

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const prevReplacementPrompt = useRef(replacementPrompt);

  useEffect(() => {
    if (prevReplacementPrompt.current !== replacementPrompt) {
      setSelectedItemId(null);
      prevReplacementPrompt.current = replacementPrompt;
    }
  }, [replacementPrompt]);

  const isOpen = !!replacementPrompt;
  const side: CartSide | null = replacementPrompt
    ? replacementPrompt.side
    : null;
  const items = side === "send" ? selectedSendItems : selectedReceiveItems;
  const newItem = replacementPrompt?.newItem ?? null;

  const handleClose = useCallback(() => {
    closeReplacementPrompt();
  }, [closeReplacementPrompt]);

  const handleReplace = useCallback(() => {
    if (selectedItemId) {
      replaceItem(selectedItemId);
    }
  }, [replaceItem, selectedItemId]);

  if (!replacementPrompt || !side || !newItem) {
    return null;
  }

  const sideLabel =
    side === "send" ? tTradeCommon("YOUR_OFFER") : tTradeCommon("YOU_RECEIVE");
  const description = tCartLimit("DESCRIPTION", { sideLabel });
  const incomingLabel = tCartLimit("INCOMING_ITEM_LABEL");
  const replacePromptLabel = tCartLimit("REPLACE_PROMPT");
  const replaceButtonLabel = tCartLimit("REPLACE_BUTTON");

  const renderItemPreview = (item: SelectableItem, priceSide: CartSide) => {
    const price = getItemPrice(item, priceSide);
    return (
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-md bg-[#141823]">
          {item.image ? (
            <Image
              unoptimized
              alt={item.displayName || "Item"}
              className="object-cover"
              height={64}
              src={item.image}
              width={64}
            />
          ) : (
            <span className="text-lg font-semibold text-white/70">
              {item.displayName?.charAt(0) || "?"}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">
            {item.displayName || tViewTrade("UNNAMED_ITEM")}
          </p>
          <div className="mt-0.5 flex items-center gap-3 text-xs text-gray-400">
            {item.rarity && (
              <span className="uppercase tracking-wide">
                {item.chroma ? "CHROMA" : item.rarity}
              </span>
            )}
            <span className="flex items-center gap-1 text-white">
              <CoinIcon className="h-4 w-4" />
              {price.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Modal
      backdrop="opaque"
      isOpen={isOpen}
      placement="center"
      size="md"
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
        }
      }}
    >
      <ModalContent className="border border-[#1E2435] bg-[#0C0E15] text-white">
        <ModalHeader className="flex flex-col items-start gap-1">
          <p className="text-lg font-semibold">{tCartLimit("TITLE")}</p>
          <p className="text-xs text-gray-400">{description}</p>
        </ModalHeader>
        <ModalBody className="space-y-4">
          <div>
            <p className="mb-2 text-xs uppercase tracking-wide text-gray-400">
              {incomingLabel}
            </p>
            <div className="rounded-lg border border-[#1E2435] bg-[#101523] p-3">
              {renderItemPreview(newItem, side)}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs uppercase tracking-wide text-gray-400">
              {replacePromptLabel}
            </p>
            <div className="space-y-2">
              {items.map((item) => {
                const isSelected = selectedItemId === item.id;
                return (
                  <button
                    key={item.id}
                    className={`w-full rounded-lg border p-3 text-start transition-colors ${
                      isSelected
                        ? "border-[#EA384D] bg-[#191F30]"
                        : "border-[#1E2435] bg-[#101523] hover:border-[#293147]"
                    }`}
                    type="button"
                    onClick={() => setSelectedItemId(item.id)}
                  >
                    <div className="flex items-center justify-between gap-3">
                      {renderItemPreview(item, side)}
                      {item.selectedQuantity > 1 && (
                        <span className="text-xs font-medium text-gray-400">
                          x{item.selectedQuantity}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </ModalBody>
        <ModalFooter className="flex justify-end gap-2">
          <Button
            className="bg-transparent text-gray-300"
            variant="flat"
            onPress={handleClose}
          >
            {tCommon("CANCEL")}
          </Button>
          <Button
            className="bg-btn-grad text-white"
            isDisabled={!selectedItemId}
            onPress={handleReplace}
          >
            {replaceButtonLabel}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default CartReplacementModal;
