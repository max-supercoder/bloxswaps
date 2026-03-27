import { Button, Modal } from "@heroui/react";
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
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            handleClose();
          }
        }}
        variant="opaque"
      >
        <Modal.Container
          className="w-full max-w-md"
          placement="center"
          size="md"
        >
          <Modal.Dialog className="relative w-full overflow-hidden rounded-[14px] border border-[#1E2435] bg-[#0C0E15] text-white shadow-xl">
            <Modal.CloseTrigger className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
            <Modal.Header className="flex flex-col items-start gap-1 px-6 py-4">
              <Modal.Heading className="text-lg font-semibold">
                {tCartLimit("TITLE")}
              </Modal.Heading>
              <p className="text-xs text-gray-400">{description}</p>
            </Modal.Header>
            <Modal.Body className="space-y-4 px-6 pb-6">
              <div>
                <p className="mb-2 text-xs uppercase tracking-wide text-gray-400">
                  {incomingLabel}
                </p>
                <div className="rounded-[12px] border border-[#1E2435] bg-[#101523] p-3">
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
                        className={`w-full rounded-[12px] border p-3 text-start transition-colors ${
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
            </Modal.Body>
            <Modal.Footer className="flex justify-end gap-2 border-t border-[#1E2435] px-6 py-4">
              <Button
                className="h-10 rounded-[12px] bg-transparent px-4 text-gray-300"
                variant="ghost"
                onPress={handleClose}
              >
                {tCommon("CANCEL")}
              </Button>
              <Button
                className="h-10 rounded-[12px] bg-btn-grad px-4 text-white"
                isDisabled={!selectedItemId}
                onPress={handleReplace}
              >
                {replaceButtonLabel}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};

export default CartReplacementModal;
