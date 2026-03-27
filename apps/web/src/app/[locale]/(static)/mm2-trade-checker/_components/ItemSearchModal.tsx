"use client";

import { Modal, SearchField } from "@heroui/react";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import type { InventoryItem } from "@web/src/@types/api.responses";
import {
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useDebounce } from "use-debounce";

type ItemSearchModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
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

    const normalizedQuery = debouncedQuery.toLowerCase();
    return items
      .filter(
        (item) =>
          item.displayName.toLowerCase().includes(normalizedQuery) ||
          item.type.toLowerCase().includes(normalizedQuery) ||
          item.rarity.toLowerCase().includes(normalizedQuery),
      )
      .slice(0, 60);
  }, [items, debouncedQuery]);

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => {
          setQuery("");
          onOpenChange(open);
        }}
        variant="blur"
      >
        <Modal.Container
          className="w-full max-w-2xl"
          placement="center"
          scroll="inside"
          size="lg"
        >
          <Modal.Dialog className="relative w-full overflow-hidden rounded-[14px] border border-white/10 bg-[#0F1219] shadow-xl">
            <Modal.CloseTrigger className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
            <Modal.Header className="flex flex-col gap-2 px-6 py-4 pr-16">
              <Modal.Heading className="text-lg font-bold text-white">
                {t("SEARCH_MODAL.TITLE")}
              </Modal.Heading>
              <SearchField
                aria-label={t("SEARCH_MODAL.PLACEHOLDER")}
                autoFocus
                className="w-full"
                value={query}
                variant="secondary"
                onChange={setQuery}
              >
                <SearchField.Group className="rounded-md border border-white/10 bg-white/5 shadow-none">
                  <SearchField.SearchIcon className="text-white/40" />
                  <SearchField.Input
                    className="py-2.5 text-white placeholder:text-white/30"
                    placeholder={t("SEARCH_MODAL.PLACEHOLDER")}
                  />
                  <SearchField.ClearButton className="text-white/40 hover:text-white/70" />
                </SearchField.Group>
              </SearchField>
            </Modal.Header>
            <Modal.Body className="px-6 pb-6">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-white/40">
                  {t("SEARCH_MODAL.NO_RESULTS")}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                  {filtered.map((item) => {
                    const isAdded = existingItemIds.has(item.id);
                    return (
                      <SearchResultCard
                        key={item.id}
                        isAdded={isAdded}
                        item={item}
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
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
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
      className="relative cursor-pointer overflow-hidden rounded-[12px] transition-all hover:scale-[1.02] hover:ring-1 hover:ring-white/30"
      style={{
        background: rarityGradient,
        borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
      }}
      type="button"
      onClick={onSelect}
    >
      {isAdded ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50">
          <PencilSimpleIcon className="h-4 w-4 text-white/80" weight="bold" />
        </div>
      ) : null}
      <div className="flex flex-col items-center gap-0.5 p-1.5">
        <div className="relative h-10 w-10 sm:h-12 sm:w-12">
          <Image
            unoptimized
            alt={item.displayName}
            className="object-contain"
            fill
            src={item.image || fallbackImage}
          />
        </div>
        <p className="w-full truncate text-center text-[9px] font-semibold leading-tight text-white sm:text-[10px]">
          {item.displayName}
        </p>
        <div className="flex items-center gap-0.5">
          <CoinIcon className="h-2.5 w-2.5" />
          <span className="text-[9px] font-medium text-gray-400 sm:text-[10px]">
            {marketPrice}
          </span>
        </div>
      </div>
    </button>
  );
}
