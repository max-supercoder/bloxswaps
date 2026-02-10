"use client";

import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import { abbreviatePrice } from "@web/src/lib/utils";
import {
  Button,
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
  NumberInput,
} from "@heroui/react";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Image from "next/image";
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
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size="sm"
      backdrop="blur"
      classNames={{
        base: "bg-[#0F1219] border border-white/10",
        closeButton: "text-white/60 hover:text-white",
      }}
    >
      <ModalContent>
        <ModalHeader>
          <h3 className="text-lg font-bold text-white">
            {t("EDIT_MODAL.TITLE")}
          </h3>
        </ModalHeader>
        <ModalBody className="pb-5">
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
        </ModalBody>
      </ModalContent>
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
      {/* Item preview */}
      <div className="flex items-center gap-3 w-full bg-white/5 rounded-lg p-3">
        <div className="relative w-14 h-14 shrink-0">
          <Image
            unoptimized
            alt={item.displayName}
            className="object-contain"
            fill
            src={item.image || fallbackImage}
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white truncate">
            {item.displayName}
          </p>
          <p className="text-xs font-medium" style={{ color: rarityColor }}>
            {item.type}
          </p>
          <div className="flex items-center gap-1 mt-0.5">
            <CoinIcon className="w-3 h-3" />
            <span className="text-xs text-gray-400">{marketPrice}</span>
          </div>
        </div>
      </div>

      {/* Quantity controls */}
      <div className="w-full">
        <label className="text-xs font-medium text-white/60 mb-1.5 block">
          {t("EDIT_MODAL.QUANTITY")}
        </label>
        <div className="flex items-center gap-2">
          <Button
            isIconOnly
            size="sm"
            variant="flat"
            className="bg-white/10 text-white"
            isDisabled={quantity <= 1}
            onPress={() => onQuantityChange(quantity - 1)}
          >
            <MinusIcon className="h-4 w-4" weight="bold" />
          </Button>
          <NumberInput
            value={quantity}
            minValue={1}
            maxValue={4}
            hideStepper
            onValueChange={onQuantityChange}
            classNames={{
              base: "flex-1",
              inputWrapper: "bg-white/5 border border-white/10",
              input: "text-center text-white text-base",
            }}
          />
          <Button
            isIconOnly
            size="sm"
            variant="flat"
            className="bg-white/10 text-white"
            isDisabled={quantity >= 4}
            onPress={() => onQuantityChange(quantity + 1)}
          >
            <PlusIcon className="h-4 w-4" weight="bold" />
          </Button>
        </div>
      </div>

      {/* Remove button */}
      <Button
        fullWidth
        color="danger"
        variant="flat"
        onPress={onRemove}
      >
        {t("EDIT_MODAL.REMOVE")}
      </Button>
    </div>
  );
}
