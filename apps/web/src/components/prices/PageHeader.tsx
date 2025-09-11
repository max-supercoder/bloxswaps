'use client';

import { Href } from '@web/data/Navigation';
import { Breadcrumbs } from '@web/src/components/Breadcrumbs';
import type { Locale } from '@web/src/i18n/request';
import { useMemo } from 'react';

type Props = {
  locale: Locale;
};

export default function PageHeader({ locale }: Props) {
  const breadcrumbItems = useMemo(
    () => [
      { label: 'Home', href: '/' as Href },
      { label: 'Price Sheet', href: '/prices' as Href },
    ],
    []
  );

  return (
    <>
      <Breadcrumbs items={breadcrumbItems} locale={locale} />

      <div className="flex items-end flex-wrap gap-3 mt-2 sm:mt-3">
        <div className="mr-auto">
          <h1 className="text-xl sm:text-2xl font-semibold text-white">Price Sheet</h1>
          <p className="text-xs sm:text-sm text-white/60">
            Live prices, availability and market values for all items.
          </p>
        </div>
      </div>
    </>
  );
}
