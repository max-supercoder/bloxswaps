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
};

function titleCase(input: string) {
  return input.charAt(0).toUpperCase() + input.slice(1).toLowerCase();
}

export default function PageHeader({ locale, rarity, type }: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET");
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

      <div className="flex items-end flex-wrap gap-3">
        <div className="me-auto">
          <h1 className="text-xl sm:text-2xl font-semibold text-white leading-6">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-white/60 leading-6">
            {subtitle}
          </p>
        </div>
      </div>
    </>
  );
}
