"use client";

import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ItemShelf, type OwnedQuantities } from "./ItemTile";
import SegmentedControl from "./SegmentedControl";

const TRENDING_COUNT = 10;

// Only the 24h delta ships on the value-sheet payload; the longer windows need a
// price-history aggregate the API doesn't expose, so they stay unpickable for now.
const RANGES = [
  { id: "24h", labelKey: "RANGE_24H" },
  { id: "7d", labelKey: "RANGE_7D" },
  { id: "30d", labelKey: "RANGE_30D" },
] as const;

type Range = (typeof RANGES)[number]["id"];

const UNAVAILABLE_RANGES: readonly Range[] = ["7d", "30d"];

export default function TrendingSection({
  items,
  ownedQuantities,
  onSelectItem,
}: {
  items: ValueSheetItemResponseDto[];
  ownedQuantities: OwnedQuantities;
  onSelectItem: (item: ValueSheetItemResponseDto) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.TRENDING");
  const [range, setRange] = useState<Range>("24h");

  const trending = useMemo(() => {
    const moved = items.filter((item) => item.priceChange24h !== null);

    const ranked =
      moved.length > 0
        ? moved.sort((a, b) =>
            new Decimal(b.priceChange24h ?? 0).comparedTo(
              new Decimal(a.priceChange24h ?? 0),
            ),
          )
        : [...items].sort((a, b) => b.holderCount - a.holderCount);

    return ranked.slice(0, TRENDING_COUNT);
  }, [items]);

  if (trending.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-3 max-sm:justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-white">
          {t("TITLE")}
        </h2>
        <SegmentedControl<Range>
          ariaLabel={t("RANGE_ARIA")}
          disabledIds={UNAVAILABLE_RANGES}
          options={RANGES.map((option) => ({
            id: option.id,
            label: t(option.labelKey),
          }))}
          size="sm"
          value={range}
          onChange={setRange}
        />
      </div>

      <ItemShelf
        items={trending}
        ownedQuantities={ownedQuantities}
        onSelectItem={onSelectItem}
      />
    </section>
  );
}
