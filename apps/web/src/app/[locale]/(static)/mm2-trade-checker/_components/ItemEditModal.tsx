"use client";

import { Button, Modal } from "@heroui/react";
import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import type { TradeSlotItem } from "./TradeSlot";

type ItemEditModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  slot: TradeSlotItem | null;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
};

export default function ItemEditModal({
  isOpen,
  onOpenChange,
  slot,
  onQuantityChange,
  onRemove,
}: ItemEditModalProps) {
  const t = useTranslations("PAGES.TRADE_CHECKER");

  if (!slot) return null;

  const { item, quantity } = slot;

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        variant="blur"
      >
        <Modal.Container
          className="w-full max-w-sm"
          placement="center"
          size="sm"
        >
          <Modal.Dialog className="relative w-full overflow-hidden rounded-[14px] border border-white/10 bg-[#0F1219] shadow-xl">
            <Modal.CloseTrigger className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
            <Modal.Header className="px-6 py-4">
              <Modal.Heading className="text-lg font-bold text-white">
                {t("EDIT_MODAL.TITLE")}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="px-6 pb-6">
              <ItemEditContent
                item={item}
                quantity={quantity}
                onQuantityChange={onQuantityChange}
                onRemove={() => {
                  onRemove();
                  onOpenChange(false);
                }}
                t={t}
              />
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function ItemEditContent({
  item,
  quantity,
  onQuantityChange,
  onRemove,
  t,
}: {
  item: TradeSlotItem["item"];
  quantity: number;
  onQuantityChange: (q: number) => void;
  onRemove: () => void;
  t: ReturnType<typeof useTranslations>;
}) {
  const rarityColor = useMemo(
    () => (item.chroma ? "#FE02D3" : getRarityColor(item.rarity)),
    [item.rarity, item.chroma],
  );
  const marketPrice = useMemo(() => {
    const price = item.currentPrices?.marketPrice;
    return price ? abbreviatePrice(new Decimal(price).toString()) : "0";
  }, [item.currentPrices?.marketPrice]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full items-center gap-3 rounded-[12px] bg-white/5 p-3">
        <div className="relative h-14 w-14 shrink-0">
          <Image
            unoptimized
            alt={item.displayName}
            className="object-contain"
            fill
            src={item.image || fallbackImage}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">
            {item.displayName}
          </p>
          <p className="text-xs font-medium" style={{ color: rarityColor }}>
            {item.type}
          </p>
          <div className="mt-0.5 flex items-center gap-1">
            <CoinIcon className="h-3 w-3" />
            <span className="text-xs text-gray-400">{marketPrice}</span>
          </div>
        </div>
      </div>

      <div className="w-full">
        <span className="mb-1.5 block text-xs font-medium text-white/60">
          {t("EDIT_MODAL.QUANTITY")}
        </span>
        <div className="flex items-center gap-2">
          <Button
            isIconOnly
            className="bg-white/10 text-white"
            isDisabled={quantity <= 1}
            size="sm"
            variant="ghost"
            onPress={() => onQuantityChange(quantity - 1)}
          >
            <MinusIcon className="h-4 w-4" weight="bold" />
          </Button>

          <input
            className="h-10 flex-1 rounded-[12px] border border-white/10 bg-white/5 px-3 text-center text-base text-white outline-none transition-colors focus:border-accent/70"
            min={1}
            type="number"
            value={quantity}
            onChange={(e) => {
              const nextQuantity = parseInt(e.target.value, 10);
              onQuantityChange(
                Number.isFinite(nextQuantity) ? nextQuantity : 1,
              );
            }}
          />

          <Button
            isIconOnly
            className="bg-white/10 text-white"
            size="sm"
            variant="ghost"
            onPress={() => onQuantityChange(quantity + 1)}
          >
            <PlusIcon className="h-4 w-4" weight="bold" />
          </Button>
        </div>
      </div>

      <Button
        className="h-10 rounded-[12px]"
        fullWidth
        variant="danger"
        onPress={onRemove}
      >
        {t("EDIT_MODAL.REMOVE")}
      </Button>
    </div>
  );
}
