'use client';

import { Card, CardBody, Spinner } from '@heroui/react';
import type { InventoryItem } from '@web/src/@types/api.responses';
import FiltersBar, { SortDir, SortKey } from '@web/src/components/prices/FiltersBar';
import ItemsTable from '@web/src/components/prices/ItemsTable';
import PageHeader from '@web/src/components/prices/PageHeader';
import PaginationFooter from '@web/src/components/prices/PaginationFooter';
import type { Locale } from '@web/src/i18n/request';
import Decimal from 'decimal.js';
import { useLocale } from 'next-intl';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useDebounce } from 'use-debounce';

type Props = {
  items: InventoryItem[];
};

export default function Client({ items }: Props) {
  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>(() => 'market');
  const [dir, setDir] = useState<SortDir>(() => 'desc');
  const [debouncedQuery] = useDebounce(query, 300);

  const locale = useLocale() as Locale;

  const types = useMemo(
    () => Array.from(new Set(items.map((i) => i.type).filter(Boolean))).sort(),
    [items]
  );
  const rarities = useMemo(
    () => Array.from(new Set(items.map((i) => i.rarity).filter(Boolean))).sort(),
    [items]
  );

  const filtered = useMemo(() => {
    let out = items;
    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase();
      out = out.filter((i) => i.displayName.toLowerCase().includes(q));
    }
    if (rarity) {
      out = out.filter((i) => (i.rarity || '').toLowerCase() === rarity.toLowerCase());
    }
    if (type) {
      out = out.filter((i) => (i.type || '').toLowerCase() === type.toLowerCase());
    }

    const marketPrice = (i: InventoryItem) =>
      new Decimal(i.currentPrices ? (i.currentPrices.marketPrice ?? 0) : 0);

    out = [...out].sort((a, b) => {
      switch (sort) {
        case 'name':
          return dir === 'asc'
            ? a.displayName.localeCompare(b.displayName)
            : b.displayName.localeCompare(a.displayName);
        case 'market':
        default:
          return dir === 'asc'
            ? marketPrice(a).comparedTo(marketPrice(b))
            : marketPrice(b).comparedTo(marketPrice(a));
      }
    });

    return out;
  }, [items, debouncedQuery, rarity, type, sort, dir]);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  useEffect(() => setPage(1), [query, rarity, type, sort, dir]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));

  // Clamp or reset page when page size or filtered length changes
  useEffect(() => {
    // If current page is out of range after changes, clamp it
    setPage((p) => Math.min(Math.max(1, p), pageCount));
  }, [pageCount]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  return (
    <div className="px-4 sm:px-6 lg:px-16 py-4 sm:py-6 mx-auto max-w-[120rem]">
      <PageHeader locale={locale} />

      <div className="flex flex-col gap-6">
        <FiltersBar
          dir={dir}
          query={query}
          rarities={rarities}
          selectedRarity={rarity}
          selectedType={type}
          sort={sort}
          types={types}
          onDirChange={setDir}
          onQueryChange={setQuery}
          onRarityChange={setRarity}
          onSortChange={setSort}
          onTypeChange={setType}
        />

        <Card className="bg-black/40 backdrop-blur border border-white/10">
          <CardBody className="p-0">
            <ItemsTable items={paged} />
          </CardBody>
        </Card>

        <PaginationFooter
          filteredCount={filtered.length}
          page={page}
          pageCount={pageCount}
          pagedCount={paged.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            // Reset to first page for UX clarity when size changes
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
