"use client";

import type { Href } from "@web/data/Navigation";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import type { Locale } from "@web/src/i18n/utils";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

type Props = {
  locale: Locale;
};

export default function PageHeader({ locale }: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET");
  const tb = useTranslations("COMMON.BREADCRUMBS");
  const breadcrumbItems = useMemo(
    () => [
      { label: tb("HOME"), href: "/" as Href },
      { label: t("TITLE"), href: "/mm2-values" as Href },
    ],
    [t, tb],
  );

  return (
    <>
      <Breadcrumbs items={breadcrumbItems} locale={locale} />

      <div className="flex items-end flex-wrap gap-3">
        <div className="me-auto">
          <h1 className="text-xl sm:text-2xl font-semibold text-white leading-6">
            {t("TITLE")}
          </h1>
          <p className="text-xs sm:text-sm text-white/60 leading-6">
            {t("SUBTITLE")}
          </p>
        </div>
      </div>
    </>
  );
}
