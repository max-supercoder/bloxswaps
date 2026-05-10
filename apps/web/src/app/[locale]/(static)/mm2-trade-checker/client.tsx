"use client";

import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { Button } from "@heroui/react";
import { TrashIcon } from "@phosphor-icons/react";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useState } from "react";
import ItemEditModal from "./_components/ItemEditModal";
import ItemSearchModal from "./_components/ItemSearchModal";
import TradeCheckerBoard from "./_components/TradeCheckerBoard";
import TradeResult, { getTradeResult } from "./_components/TradeResult";
import type { TradeSlotItem } from "./_components/TradeSlot";

type Props = {
  items: ItemDetailsQuantityResponseDto[];
};

const EMPTY_SLOTS: (TradeSlotItem | null)[] = [null, null, null, null];

function calculateTotal(slots: (TradeSlotItem | null)[]): Decimal {
  return slots.reduce((sum, slot) => {
    if (!slot) return sum;
    const price = new Decimal(slot.item.currentPrices?.marketPrice ?? 0);
    return sum.plus(price.times(slot.quantity));
  }, new Decimal(0));
}

export default function Client({ items }: Props) {
  const t = useTranslations("PAGES.TRADE_CHECKER");

  const [yourOffer, setYourOffer] = useState<(TradeSlotItem | null)[]>([
    ...EMPTY_SLOTS,
  ]);
  const [theirOffer, setTheirOffer] = useState<(TradeSlotItem | null)[]>([
    ...EMPTY_SLOTS,
  ]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [activeSide, setActiveSide] = useState<"your" | "their">("your");
  const [activeSlotIndex, setActiveSlotIndex] = useState(0);
  const yourTotal = calculateTotal(yourOffer);
  const theirTotal = calculateTotal(theirOffer);
  const result = getTradeResult(yourTotal, theirTotal);

  const activeSlots = activeSide === "your" ? yourOffer : theirOffer;
  const existingItemIds = new Set(
    activeSlots
      .filter((s): s is TradeSlotItem => s !== null)
      .map((s) => s.item.id),
  );
  const activeSlot = activeSlots[activeSlotIndex] ?? null;

  const handleSlotClick = (side: "your" | "their", index: number) => {
    setActiveSide(side);
    setActiveSlotIndex(index);

    const slots = side === "your" ? yourOffer : theirOffer;
    if (slots[index] === null) {
      setIsSearchOpen(true);
      return;
    }

    setIsEditOpen(true);
  };

  const handleSelectItem = (item: ItemDetailsQuantityResponseDto) => {
    const setter = activeSide === "your" ? setYourOffer : setTheirOffer;
    setter((prev) => {
      const next = [...prev];
      next[activeSlotIndex] = { item, quantity: 1 };
      return next;
    });
    setIsSearchOpen(false);
  };

  const handleQuantityChange = (quantity: number) => {
    const setter = activeSide === "your" ? setYourOffer : setTheirOffer;
    setter((prev) => {
      const next = [...prev];
      const slot = next[activeSlotIndex];
      if (slot) {
        next[activeSlotIndex] = { ...slot, quantity };
      }
      return next;
    });
  };

  const handleRemoveItem = () => {
    const setter = activeSide === "your" ? setYourOffer : setTheirOffer;
    setter((prev) => {
      const next = [...prev];
      next[activeSlotIndex] = null;
      return next;
    });
  };

  const handleEditExisting = (itemId: string) => {
    const slotIndex = activeSlots.findIndex((s) => s?.item.id === itemId);
    if (slotIndex === -1) return;

    setActiveSlotIndex(slotIndex);
    setIsSearchOpen(false);
    setIsEditOpen(true);
  };

  const handleClearAll = () => {
    setYourOffer([...EMPTY_SLOTS]);
    setTheirOffer([...EMPTY_SLOTS]);
  };

  const hasItems =
    yourOffer.some((s) => s !== null) || theirOffer.some((s) => s !== null);

  return (
    <div className="mx-auto mt-10 flex min-h-screen max-w-3xl flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-10 lg:px-16">
      <div className="mb-4 flex w-full items-start justify-between sm:mb-6">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white">
            {t("TITLE")}
          </h1>
          <p className="text-xs sm:text-sm text-white/50 mt-0.5 sm:mt-1">
            {t("SUBTITLE")}
          </p>
        </div>
        {hasItems && (
          <Button
            size="sm"
            variant="ghost"
            className="bg-white/5 text-white/60 hover:text-white shrink-0 ml-2"
            onPress={handleClearAll}
          >
            <TrashIcon className="h-4 w-4" />
            {t("CLEAR_ALL")}
          </Button>
        )}
      </div>

      <div className="w-full rounded-xl border border-white/6 bg-white/2 p-3 sm:p-4 md:p-6">
        <TradeCheckerBoard
          yourOffer={yourOffer}
          theirOffer={theirOffer}
          yourTotal={yourTotal}
          theirTotal={theirTotal}
          onSlotClick={handleSlotClick}
        />

        <div className="w-full h-px bg-white/10 my-4" />

        <TradeResult
          yourTotal={yourTotal}
          theirTotal={theirTotal}
          result={result}
        />
      </div>

      <ItemSearchModal
        isOpen={isSearchOpen}
        onOpenChange={setIsSearchOpen}
        items={items}
        existingItemIds={existingItemIds}
        onSelect={handleSelectItem}
        onEditExisting={handleEditExisting}
      />
      <ItemEditModal
        isOpen={isEditOpen}
        onOpenChange={setIsEditOpen}
        slot={activeSlot}
        onQuantityChange={handleQuantityChange}
        onRemove={handleRemoveItem}
      />
    </div>
  );
}
