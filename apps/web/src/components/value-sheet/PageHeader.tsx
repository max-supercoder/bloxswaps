"use client";

import type { Href } from "@web/data/Navigation";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import type { Locale } from "@web/src/i18n/utils";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

type Props = {
  locale: Locale;
  rarity?: string;
};

function titleCase(input: string) {
  return input.charAt(0).toUpperCase() + input.slice(1).toLowerCase();
}

export default function PageHeader({ locale, rarity }: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET");
  const tRarity = useTranslations("PAGES.VALUE_SHEET.RARITY_PAGE");
  const tb = useTranslations("COMMON.BREADCRUMBS");

  const rarityName = rarity ? titleCase(rarity) : null;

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
    }
    return items;
  }, [t, tb, rarity, rarityName]);

  const title =
    rarity && rarityName
      ? tRarity("TITLE", { rarity: rarityName })
      : t("TITLE");
  const subtitle =
    rarity && rarityName
      ? tRarity("SUBTITLE", { rarity: rarityName })
      : t("SUBTITLE");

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
