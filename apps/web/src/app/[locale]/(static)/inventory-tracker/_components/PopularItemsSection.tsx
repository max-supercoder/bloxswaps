"use client";

import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import { Link } from "@web/src/i18n/navigation";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ITEM_PAGE_SIZE } from "../constants";
import { RarityFilter, SortSelect } from "./FilterControls";
import { ItemShelf, type OwnedQuantities } from "./ItemTile";
import LoadMoreButton from "./LoadMoreButton";
import SegmentedControl from "./SegmentedControl";

const SORTS = [
  { id: "owners", labelKey: "SORT_OWNERS" },
  { id: "value", labelKey: "SORT_VALUE" },
  { id: "name", labelKey: "SORT_NAME" },
] as const;

type Sort = (typeof SORTS)[number]["id"];

const ALL_TYPES = "all";

const TYPE_LABEL_KEYS: Partial<
  Record<
    ValueSheetItemResponseDto["type"],
    "TYPES.GUN" | "TYPES.KNIFE" | "TYPES.PET"
  >
> = {
  Gun: "TYPES.GUN",
  Knife: "TYPES.KNIFE",
  Pet: "TYPES.PET",
};

// Descending trade popularity — types with no rank sort alphabetically after these
const TYPE_ORDER = ["Knife", "Gun", "Pet"];

function sortItems(items: ValueSheetItemResponseDto[], sort: Sort) {
  return [...items].sort((a, b) => {
    if (sort === "name") return a.displayName.localeCompare(b.displayName);
    if (sort === "value") {
      return new Decimal(b.currentPrices?.marketPrice ?? 0).comparedTo(
        new Decimal(a.currentPrices?.marketPrice ?? 0),
      );
    }
    return b.holderCount - a.holderCount;
  });
}

export default function PopularItemsSection({
  items,
  ownedQuantities,
  onSelectItem,
}: {
  items: ValueSheetItemResponseDto[];
  ownedQuantities: OwnedQuantities;
  onSelectItem: (item: ValueSheetItemResponseDto) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.POPULAR");
  const [type, setType] = useState<
    ValueSheetItemResponseDto["type"] | typeof ALL_TYPES
  >(ALL_TYPES);
  const [rarities, setRarities] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<Sort>("owners");
  const [visibleCount, setVisibleCount] = useState(ITEM_PAGE_SIZE);

  function typeLabel(itemType: ValueSheetItemResponseDto["type"]) {
    const key = TYPE_LABEL_KEYS[itemType];
    return key ? t(key) : itemType;
  }

  const types = useMemo(() => {
    const present = [...new Set(items.map((item) => item.type))];
    return present.sort((a, b) => {
      const rankA = TYPE_ORDER.indexOf(a);
      const rankB = TYPE_ORDER.indexOf(b);
      if (rankA !== rankB)
        return (rankA + 1 || Infinity) - (rankB + 1 || Infinity);
      return a.localeCompare(b);
    });
  }, [items]);

  const rarityCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      counts.set(item.rarity, (counts.get(item.rarity) ?? 0) + 1);
    }
    return counts;
  }, [items]);

  const filtered = useMemo(() => {
    const matching = items.filter(
      (item) =>
        (type === ALL_TYPES || item.type === type) &&
        (rarities.size === 0 || rarities.has(item.rarity)),
    );
    return sortItems(matching, sort);
  }, [items, type, rarities, sort]);

  const visible = filtered.slice(0, visibleCount);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-white">
          {t("TITLE")}
        </h2>
        <Link
          className="shrink-0 text-xs text-white/45 transition-colors hover:text-white"
          href="/mm2-values"
        >
          {t("VIEW_ALL")}
        </Link>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <SegmentedControl
          ariaLabel={t("TYPE_ARIA")}
          className="max-w-full self-start overflow-x-auto scrollbar-none"
          options={[
            { id: ALL_TYPES, label: t("ALL_ITEMS") },
            ...types.map((itemType) => ({
              id: itemType,
              label: typeLabel(itemType),
            })),
          ]}
          value={type}
          onChange={setType}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <RarityFilter
            className="w-full justify-center sm:w-auto sm:justify-start"
            counts={rarityCounts}
            selected={rarities}
            onChange={setRarities}
          />
          <SortSelect<Sort>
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
        <ItemShelf
          items={visible}
          ownedQuantities={ownedQuantities}
          onSelectItem={onSelectItem}
        />
      )}

      {visibleCount < filtered.length ? (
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
