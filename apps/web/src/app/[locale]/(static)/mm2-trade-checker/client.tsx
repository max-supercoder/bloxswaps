"use client";

import { Button, useDisclosure } from "@heroui/react";
import { TrashIcon } from "@phosphor-icons/react";
import type { InventoryItem } from "@web/src/@types/api.responses";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import ItemEditModal from "./_components/ItemEditModal";
import ItemSearchModal from "./_components/ItemSearchModal";
import TradeCheckerBoard from "./_components/TradeCheckerBoard";
import TradeResult, { getTradeResult } from "./_components/TradeResult";
import type { TradeSlotItem } from "./_components/TradeSlot";

type Props = {
  items: InventoryItem[];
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

  // Modal state
  const {
    isOpen: isSearchOpen,
    onOpen: onSearchOpen,
    onClose: onSearchClose,
    onOpenChange: onSearchOpenChange,
  } = useDisclosure();
  const {
    isOpen: isEditOpen,
    onOpen: onEditOpen,
    onOpenChange: onEditOpenChange,
  } = useDisclosure();

  const [activeSide, setActiveSide] = useState<"your" | "their">("your");
  const [activeSlotIndex, setActiveSlotIndex] = useState(0);

  // Calculations
  const yourTotal = useMemo(() => calculateTotal(yourOffer), [yourOffer]);
  const theirTotal = useMemo(() => calculateTotal(theirOffer), [theirOffer]);
  const result = useMemo(
    () => getTradeResult(yourTotal, theirTotal),
    [yourTotal, theirTotal],
  );

  // Existing item IDs for current side (to prevent duplicates)
  const existingItemIds = useMemo(() => {
    const slots = activeSide === "your" ? yourOffer : theirOffer;
    return new Set(
      slots.filter((s): s is TradeSlotItem => s !== null).map((s) => s.item.id),
    );
  }, [activeSide, yourOffer, theirOffer]);

  // Active slot for edit modal
  const activeSlot = useMemo(() => {
    const slots = activeSide === "your" ? yourOffer : theirOffer;
    return slots[activeSlotIndex] ?? null;
  }, [activeSide, activeSlotIndex, yourOffer, theirOffer]);

  const handleSlotClick = useCallback(
    (side: "your" | "their", index: number) => {
      setActiveSide(side);
      setActiveSlotIndex(index);
      const slots = side === "your" ? yourOffer : theirOffer;
      if (slots[index] === null) {
        onSearchOpen();
      } else {
        onEditOpen();
      }
    },
    [yourOffer, theirOffer, onSearchOpen, onEditOpen],
  );

  const handleSelectItem = useCallback(
    (item: InventoryItem) => {
      const setter = activeSide === "your" ? setYourOffer : setTheirOffer;
      setter((prev) => {
        const next = [...prev];
        next[activeSlotIndex] = { item, quantity: 1 };
        return next;
      });
      onSearchClose();
    },
    [activeSide, activeSlotIndex, onSearchClose],
  );

  const handleQuantityChange = useCallback(
    (quantity: number) => {
      const setter = activeSide === "your" ? setYourOffer : setTheirOffer;
      setter((prev) => {
        const next = [...prev];
        const slot = next[activeSlotIndex];
        if (slot) {
          next[activeSlotIndex] = { ...slot, quantity };
        }
        return next;
      });
    },
    [activeSide, activeSlotIndex],
  );

  const handleRemoveItem = useCallback(() => {
    const setter = activeSide === "your" ? setYourOffer : setTheirOffer;
    setter((prev) => {
      const next = [...prev];
      next[activeSlotIndex] = null;
      return next;
    });
  }, [activeSide, activeSlotIndex]);

  const handleEditExisting = useCallback(
    (itemId: string) => {
      const slots = activeSide === "your" ? yourOffer : theirOffer;
      const slotIndex = slots.findIndex((s) => s?.item.id === itemId);
      if (slotIndex === -1) return;
      setActiveSlotIndex(slotIndex);
      onSearchClose();
      onEditOpen();
    },
    [activeSide, yourOffer, theirOffer, onSearchClose, onEditOpen],
  );

  const handleClearAll = useCallback(() => {
    setYourOffer([...EMPTY_SLOTS]);
    setTheirOffer([...EMPTY_SLOTS]);
  }, []);

  const hasItems =
    yourOffer.some((s) => s !== null) || theirOffer.some((s) => s !== null);

  return (
    <div className="px-4 sm:px-6 lg:px-16 py-6 sm:py-10 mx-auto max-w-3xl mt-10 min-h-screen flex flex-col items-center justify-center">
      {/* Header */}
      <div className="flex items-start justify-between mb-4 sm:mb-6 w-full">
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
            variant="flat"
            className="bg-white/5 text-white/60 hover:text-white shrink-0 ml-2"
            startContent={<TrashIcon className="h-4 w-4" />}
            onPress={handleClearAll}
          >
            {t("CLEAR_ALL")}
          </Button>
        )}
      </div>

      {/* Board */}
      <div className="bg-white/2 border border-white/6 rounded-xl p-3 sm:p-4 md:p-6 w-full">
        <TradeCheckerBoard
          yourOffer={yourOffer}
          theirOffer={theirOffer}
          yourTotal={yourTotal}
          theirTotal={theirTotal}
          onSlotClick={handleSlotClick}
        />

        {/* Divider */}
        <div className="w-full h-px bg-white/10 my-4" />

        {/* Result */}
        <TradeResult
          yourTotal={yourTotal}
          theirTotal={theirTotal}
          result={result}
        />
      </div>

      {/* Modals */}
      <ItemSearchModal
        isOpen={isSearchOpen}
        onOpenChange={onSearchOpenChange}
        items={items}
        existingItemIds={existingItemIds}
        onSelect={handleSelectItem}
        onEditExisting={handleEditExisting}
      />
      <ItemEditModal
        isOpen={isEditOpen}
        onOpenChange={onEditOpenChange}
        slot={activeSlot}
        onQuantityChange={handleQuantityChange}
        onRemove={handleRemoveItem}
      />
    </div>
  );
}
