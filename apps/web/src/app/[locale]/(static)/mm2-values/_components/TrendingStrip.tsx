"use client";

import type { TrendingItemResponseDto } from "@bloxswaps/dto";
import { FireIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import ItemCard from "./ItemCard";

const compactNumber = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

export default function TrendingStrip({
  items,
}: {
  items: TrendingItemResponseDto[];
}) {
  const t = useTranslations("PAGES.VALUE_SHEET.TRENDING");
  if (!Array.isArray(items) || items.length === 0) return null;

  return (
    <section className="rounded-xl border border-white/8 bg-overlay p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/60">
          <FireIcon size={14} weight="fill" className="text-orange-400" />
          {t("TITLE")}
        </h2>
        <span className="text-[11px] text-white/45">{t("SUBTITLE")}</span>
      </div>

      <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
        {items.map((item, idx) => (
          <li key={item.id} className="relative w-24 shrink-0 sm:w-28">
            <ItemCard item={item} />
            <span className="pointer-events-none absolute start-1 top-1 z-10 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white/90">
              #{idx + 1}
            </span>
            <span
              className="pointer-events-none absolute end-1 top-1 z-10 inline-flex items-center gap-0.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-orange-300"
              title={t("TRADED", { count: compactNumber.format(item.volume) })}
            >
              <FireIcon size={10} weight="fill" />
              {compactNumber.format(item.volume)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
