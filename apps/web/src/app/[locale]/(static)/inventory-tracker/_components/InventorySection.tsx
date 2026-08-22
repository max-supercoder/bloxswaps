"use client";

import type { InventoryItemDetailsResponseDto } from "@bloxswaps/dto";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ITEM_PAGE_SIZE } from "../constants";
import { RarityFilter, SortSelect } from "./FilterControls";
import ItemTile, { TILE_FRAME } from "./ItemTile";
import LoadMoreButton from "./LoadMoreButton";

const SORTS = [
  { id: "value", labelKey: "SORT_VALUE" },
  { id: "quantity", labelKey: "SORT_QUANTITY" },
  { id: "name", labelKey: "SORT_NAME" },
] as const;

type Sort = (typeof SORTS)[number]["id"];

function sortInventory(
  items: InventoryItemDetailsResponseDto[],
  sort: Sort,
): InventoryItemDetailsResponseDto[] {
  return [...items].sort((a, b) => {
    if (sort === "name") return a.displayName.localeCompare(b.displayName);
    if (sort === "quantity") return b.userQuantity - a.userQuantity;
    return new Decimal(b.currentPrices?.sellPrice ?? 0).comparedTo(
      new Decimal(a.currentPrices?.sellPrice ?? 0),
    );
  });
}

export default function InventorySection({
  inventory,
}: {
  inventory: InventoryItemDetailsResponseDto[];
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.INVENTORY");
  const [rarities, setRarities] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<Sort>("value");
  const [visibleCount, setVisibleCount] = useState(ITEM_PAGE_SIZE);

  const rarityCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of inventory) {
      counts.set(item.rarity, (counts.get(item.rarity) ?? 0) + 1);
    }
    return counts;
  }, [inventory]);

  const tiles = useMemo(() => {
    const matching =
      rarities.size === 0
        ? inventory
        : inventory.filter((item) => rarities.has(item.rarity));
    return sortInventory(matching, sort).map((item) => ({
      ...item,
      quantity: item.userQuantity,
    }));
  }, [inventory, rarities, sort]);

  const visible = tiles.slice(0, visibleCount);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-white">
            {t("TITLE")}
          </h2>
          <p className="text-xs text-white/35">
            {t("COUNT", { count: inventory.length.toLocaleString() })}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <RarityFilter
            className="w-full justify-center sm:w-auto sm:justify-start"
            counts={rarityCounts}
            selected={rarities}
            onChange={setRarities}
          />
          <SortSelect
            className="w-full justify-center sm:w-auto sm:justify-start"
            label={t("SORT")}
            options={SORTS.map((option) => ({
              id: option.id,
              label: t(option.labelKey),
            }))}
            value={sort}
            onChange={setSort}
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="py-16 text-center text-sm text-white/40">{t("EMPTY")}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-px sm:overflow-hidden sm:rounded-[20px] lg:grid-cols-10">
          {visible.map((tile) => (
            <div key={tile.id} className={TILE_FRAME}>
              <ItemTile item={tile} />
            </div>
          ))}
        </div>
      )}

      {visibleCount < tiles.length ? (
        <div className="flex justify-center">
          <LoadMoreButton
            label={t("LOAD_MORE")}
            onPress={() => setVisibleCount((count) => count + ITEM_PAGE_SIZE)}
          />
        </div>
      ) : null}
    </section>
  );
}
