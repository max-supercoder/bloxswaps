"use client";

import type { Href } from "@web/data/Navigation";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import type { Locale } from "@web/src/i18n/utils";
import { useMessages, useTranslations } from "next-intl";
import { useMemo } from "react";

type Props = {
  locale: Locale;
  rarity?: string;
  type?: string;
  uniqueItems?: number;
  totalCopies?: number;
};

function titleCase(input: string) {
  return input.charAt(0).toUpperCase() + input.slice(1).toLowerCase();
}

export default function PageHeader({
  locale,
  rarity,
  type,
  uniqueItems,
  totalCopies,
}: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET");
  const tTotals = useTranslations("PAGES.VALUE_SHEET.TOTALS");
  const tRarity = useTranslations("PAGES.VALUE_SHEET.RARITY_PAGE");
  const tType = useTranslations("PAGES.VALUE_SHEET.TYPE_PAGE");
  const tb = useTranslations("COMMON.BREADCRUMBS");
  const messages = useMessages();

  const rarityName = rarity ? titleCase(rarity) : null;
  const typeName = type ? titleCase(type) : null;
  const typeSlug = type?.toLowerCase();

  const breadcrumbItems = useMemo(() => {
    const items: { label: string; href: Href }[] = [
      { label: tb("HOME"), href: "/" as Href },
      { label: t("TITLE"), href: "/mm2-values" as Href },
    ];
    if (rarity && rarityName) {
      items.push({
        label: rarityName,
        href: `/mm2-values/${rarity}` as Href,
      });
    } else if (type && typeName) {
      items.push({
        label: typeName,
        href: `/mm2-values/${typeName.toLowerCase()}` as Href,
      });
    }
    return items;
  }, [t, tb, rarity, rarityName, type, typeName]);

  const rarityH1: string | undefined = rarity
    ? messages?.PAGES?.VALUE_SHEET?.RARITY_PAGE?.BY_SLUG?.[rarity]?.H1
    : undefined;
  const typeH1: string | undefined = typeSlug
    ? messages?.PAGES?.VALUE_SHEET?.TYPE_PAGE?.BY_SLUG?.[typeSlug]?.H1
    : undefined;

  let title = t("TITLE");
  let subtitle = t("SUBTITLE");
  if (rarity && rarityName && rarityH1) {
    title = rarityH1;
    subtitle = tRarity("SUBTITLE", { rarity: rarityName });
  } else if (type && typeName && typeH1) {
    title = typeH1;
    subtitle = tType("SUBTITLE", { type: typeName });
  }

  return (
    <>
      <Breadcrumbs items={breadcrumbItems} locale={locale} />

      <div className="flex items-end flex-wrap gap-x-6 gap-y-3">
        <div className="me-auto">
          <h1 className="text-xl sm:text-2xl font-semibold text-white leading-6">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-white/60 leading-6">
            {subtitle}
          </p>
        </div>
        {uniqueItems !== undefined && totalCopies !== undefined && (
          <div className="flex items-center gap-5">
            <Stat value={uniqueItems} label={tTotals("UNIQUE_ITEMS")} />
            <div className="h-8 w-px bg-white/10" />
            <Stat value={totalCopies} label={tTotals("TOTAL_COPIES")} />
          </div>
        )}
      </div>
    </>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="text-end">
      <p className="text-base font-semibold leading-none tabular-nums text-white sm:text-lg">
        {value.toLocaleString()}
      </p>
      <p className="mt-1 text-[11px] tracking-wide text-white/45">{label}</p>
    </div>
  );
}
