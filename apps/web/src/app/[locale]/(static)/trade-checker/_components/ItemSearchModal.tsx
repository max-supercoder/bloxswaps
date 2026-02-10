"use client";

import {
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
} from "@heroui/react";
import { MagnifyingGlassIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import type { InventoryItem } from "@web/src/@types/api.responses";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import {
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useMemo, useState } from "react";
import { useDebounce } from "use-debounce";

type ItemSearchModalProps = {
  isOpen: boolean;
  onOpenChange: () => void;
  items: InventoryItem[];
  existingItemIds: Set<string>;
  onSelect: (item: InventoryItem) => void;
  onEditExisting: (itemId: string) => void;
};

export default function ItemSearchModal({
  isOpen,
  onOpenChange,
  items,
  existingItemIds,
  onSelect,
  onEditExisting,
}: ItemSearchModalProps) {
  const t = useTranslations("PAGES.TRADE_CHECKER");
  const [query, setQuery] = useState("");
  const [debouncedQuery] = useDebounce(query, 300);

  const filtered = useMemo(() => {
    if (!debouncedQuery.trim()) return items.slice(0, 60);
    const q = debouncedQuery.toLowerCase();
    return items
      .filter(
        (i) =>
          i.displayName.toLowerCase().includes(q) ||
          i.type.toLowerCase().includes(q) ||
          i.rarity.toLowerCase().includes(q),
      )
      .slice(0, 60);
  }, [items, debouncedQuery]);

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={() => {
        setQuery("");
        onOpenChange();
      }}
      size="2xl"
      backdrop="blur"
      classNames={{
        base: "bg-[#0F1219] border border-white/10",
        closeButton: "text-white/60 hover:text-white",
      }}
      scrollBehavior="inside"
    >
      <ModalContent>
        <ModalHeader className="flex flex-col gap-2 pb-2">
          <h3 className="text-lg font-bold text-white">
            {t("SEARCH_MODAL.TITLE")}
          </h3>
          <Input
            autoFocus
            placeholder={t("SEARCH_MODAL.PLACEHOLDER")}
            value={query}
            onValueChange={setQuery}
            startContent={
              <MagnifyingGlassIcon className="h-4 w-4 text-white/40" />
            }
            classNames={{
              inputWrapper: "bg-white/5 border border-white/10",
              input: "text-white placeholder:text-white/30",
            }}
          />
        </ModalHeader>
        <ModalBody className="pb-4">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-white/40 py-8">
              {t("SEARCH_MODAL.NO_RESULTS")}
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {filtered.map((item) => {
                const isAdded = existingItemIds.has(item.id);
                return (
                  <SearchResultCard
                    key={item.id}
                    item={item}
                    isAdded={isAdded}
                    onSelect={() => {
                      if (isAdded) {
                        onEditExisting(item.id);
                      } else {
                        onSelect(item);
                      }
                      setQuery("");
                    }}
                  />
                );
              })}
            </div>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}

function SearchResultCard({
  item,
  isAdded,
  onSelect,
}: {
  item: InventoryItem;
  isAdded: boolean;
  onSelect: () => void;
}) {
  const rarityColor = useMemo(
    () => (item.chroma ? "#FE02D3" : getRarityColor(item.rarity)),
    [item.rarity, item.chroma],
  );
  const rarityGradient = useMemo(
    () => getRarityGradient(item.rarity),
    [item.rarity],
  );
  const marketPrice = useMemo(() => {
    const price = item.currentPrices?.marketPrice;
    return price ? abbreviatePrice(new Decimal(price).toString()) : "0";
  }, [item.currentPrices?.marketPrice]);

  return (
    <button
      type="button"
      className="relative rounded-lg overflow-hidden transition-all cursor-pointer hover:ring-1 hover:ring-white/30 hover:scale-[1.02]"
      style={{
        background: rarityGradient,
        borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
      }}
      onClick={onSelect}
    >
      {isAdded && (
        <div className="absolute inset-0 bg-black/50 z-10 flex items-center justify-center">
          <PencilSimpleIcon className="h-4 w-4 text-white/80" weight="bold" />
        </div>
      )}
      <div className="flex flex-col items-center p-1.5 gap-0.5">
        <div className="relative w-10 h-10 sm:w-12 sm:h-12">
          <Image
            unoptimized
            alt={item.displayName}
            className="object-contain"
            fill
            src={item.image || fallbackImage}
          />
        </div>
        <p className="text-[9px] sm:text-[10px] font-semibold text-white truncate w-full text-center leading-tight">
          {item.displayName}
        </p>
        <div className="flex items-center gap-0.5">
          <CoinIcon className="w-2.5 h-2.5" />
          <span className="text-[9px] sm:text-[10px] font-medium text-gray-400">
            {marketPrice}
          </span>
        </div>
      </div>
    </button>
  );
}
