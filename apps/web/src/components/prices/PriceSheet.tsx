'use client';
import {
  Card,
  CardBody,
  Chip,
  Input,
  Pagination,
  Select,
  SelectItem,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from '@heroui/react';
import { Href } from '@web/data/Navigation';
import { InventoryItem } from '@web/src/@types/api.responses';
import { Breadcrumbs } from '@web/src/components/Breadcrumbs';
import { Locale } from '@web/src/i18n/request';
import { ItemRarity } from '@web/src/utils/constants';
import Decimal from 'decimal.js';
import Image from 'next/image';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useDebounce } from 'use-debounce';
import { useLocale } from 'use-intl';

type Props = {
  items: InventoryItem[];
};

function formatPrice(value: any) {
  try {
    const n = new Decimal(value || 0);
    if (n.isNaN()) return '-';
    return n.toNumber().toLocaleString(undefined, { maximumFractionDigits: 2 });
  } catch {
    return '-';
  }
}

function rarityHex(rarity?: string, chroma?: boolean) {
  if (chroma) return '#FE02D3';
  switch ((rarity || '').toUpperCase()) {
    case ItemRarity.UNIQUE:
      return '#D4AF37';
    case ItemRarity.ANCIENT:
      return '#7952c2';
    case ItemRarity.GODLY:
      return '#9932CC';
    case ItemRarity.VINTAGE:
      return '#FFD700';
    case ItemRarity.LEGENDARY:
      return '#B22222';
    case ItemRarity.RARE:
      return '#3CB371';
    case ItemRarity.UNCOMMON:
      return '#4169E1';
    case ItemRarity.COMMON:
      return '#A9A9A9';
    case ItemRarity.CHRISTMAS:
    case ItemRarity.HALLOWEEN:
    default:
      return '#A9A9A9';
  }
}

function hexToRgba(hex: string, alpha = 1) {
  try {
    const h = hex.replace('#', '');
    const bigint = parseInt(
      h.length === 3
        ? h
            .split('')
            .map((c) => c + c)
            .join('')
        : h,
      16
    );
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } catch {
    return `rgba(255,255,255,${alpha})`;
  }
}

export default function PriceSheet({ items }: Props) {
  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [sort, setSort] = useState<'name' | 'sell' | 'buy'>(() => 'sell');
  const [dir, setDir] = useState<'asc' | 'desc'>(() => 'desc');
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

    const price = (i: InventoryItem, field: 'sellPrice' | 'buyPrice') =>
      new Decimal(i.currentPrices ? (i.currentPrices[field] ?? 0) : 0);

    out = [...out].sort((a, b) => {
      switch (sort) {
        case 'name':
          return dir === 'asc'
            ? a.displayName.localeCompare(b.displayName)
            : b.displayName.localeCompare(a.displayName);
        case 'buy':
          return dir === 'asc'
            ? price(a, 'buyPrice').comparedTo(price(b, 'buyPrice'))
            : price(b, 'buyPrice').comparedTo(price(a, 'buyPrice'));
        case 'sell':
        default:
          return dir === 'asc'
            ? price(a, 'sellPrice').comparedTo(price(b, 'sellPrice'))
            : price(b, 'sellPrice').comparedTo(price(a, 'sellPrice'));
      }
    });

    return out;
  }, [items, debouncedQuery, rarity, type, sort, dir]);

  // Pagination to limit rows per render (prevents freezing and large HTML)
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  useEffect(() => setPage(1), [query, rarity, type, sort, dir]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const breadcrumbItems = useMemo(
    () => [
      { label: 'Home', href: '/' as Href },
      { label: 'Price Sheet', href: '/prices' as Href },
    ],
    []
  );

  return (
    <div className="px-16 py-6 mx-auto max-w-[120rem]">
      <Breadcrumbs items={breadcrumbItems} locale={locale} />

      <div className="flex flex-col gap-6">
        <div className="flex items-end flex-wrap gap-3">
          <div className="mr-auto">
            <h1 className="text-2xl font-semibold text-white">Price Sheet</h1>
            <p className="text-sm text-white/60">
              Live prices, availability and market values for all items.
            </p>
          </div>

          <Input
            aria-label="Search items"
            className="w-full sm:w-72"
            classNames={{
              base: 'h-10',
              mainWrapper: 'h-10',
              inputWrapper:
                'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus=true]:border-[#ea384d80] shadow-none',
              input: 'text-white placeholder:text-white/40 border-none',
            }}
            placeholder="Search by name..."
            value={query}
            variant="bordered"
            onValueChange={setQuery}
          />

          <Select
            aria-label="Filter by rarity"
            className="w-40"
            classNames={{
              trigger:
                'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white',
              value: 'text-white',
              listbox: 'text-white',
              popoverContent: 'bg-[#0B0F17] border border-[#FFFFFF12]',
            }}
            placeholder="Rarity"
            selectedKeys={rarity ? [rarity] : []}
            selectionMode="single"
            variant="bordered"
            onChange={(e) => setRarity(e.target.value || null)}
          >
            {rarities.map((r) => (
              <SelectItem key={r}>{r}</SelectItem>
            ))}
          </Select>

          <Select
            aria-label="Filter by type"
            className="w-40"
            classNames={{
              trigger:
                'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white',
              value: 'text-white',
              listbox: 'text-white',
              popoverContent: 'bg-[#0B0F17] border border-[#FFFFFF12]',
            }}
            placeholder="Type"
            selectedKeys={type ? [type] : []}
            selectionMode="single"
            variant="bordered"
            onChange={(e) => setType(e.target.value || null)}
          >
            {types.map((t) => (
              <SelectItem key={t}>{t}</SelectItem>
            ))}
          </Select>

          <Select
            aria-label="Sort by"
            className="w-44"
            classNames={{
              trigger:
                'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white',
              value: 'text-white',
              listbox: 'text-white',
              popoverContent: 'bg-[#0B0F17] border border-[#FFFFFF12]',
            }}
            placeholder="Sort"
            selectedKeys={[`${sort}:${dir}`]}
            selectionMode="single"
            variant="bordered"
            onChange={(e) => {
              const v = e.target.value as string;
              const [s, d] = (v || '').split(':') as [typeof sort, typeof dir];
              if (s) setSort(s);
              if (d === 'asc' || d === 'desc') setDir(d);
            }}
          >
            <SelectItem key="sell:desc">Sell Price: High → Low</SelectItem>
            <SelectItem key="sell:asc">Sell Price: Low → High</SelectItem>
            <SelectItem key="buy:desc">Buy Price: High → Low</SelectItem>
            <SelectItem key="buy:asc">Buy Price: Low → High</SelectItem>
            <SelectItem key="name:asc">Name: A → Z</SelectItem>
            <SelectItem key="name:desc">Name: Z → A</SelectItem>
          </Select>
        </div>

        <Card className="bg-black/40 backdrop-blur border border-white/10">
          <CardBody className="p-0">
            <Suspense
              fallback={
                <div className="py-16 grid place-items-center">
                  <Spinner color="default" />
                </div>
              }
            >
              <Table
                removeWrapper
                aria-label="Item prices table"
                classNames={{
                  table: 'min-w-full',
                  th: 'bg-white/5 text-white/80',
                }}
              >
                <TableHeader>
                  <TableColumn className="w-14">Item</TableColumn>
                  <TableColumn>Name</TableColumn>
                  <TableColumn>Type</TableColumn>
                  <TableColumn>Rarity</TableColumn>
                  <TableColumn className="text-right">Sell</TableColumn>
                  <TableColumn className="text-right">Buy</TableColumn>
                </TableHeader>
                <TableBody
                  emptyContent={
                    <div className="py-10 text-center text-white/60">No items to display.</div>
                  }
                >
                  {paged.map((i) => {
                    const color = rarityHex(i.rarity, i.chroma);
                    const gradient = i.chroma
                      ? 'linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)'
                      : `linear-gradient(90deg, ${hexToRgba(color, 0.6)}, ${hexToRgba(color, 0.1)})`;
                    return (
                      <TableRow key={i.id} className="hover:bg-white/5">
                        <TableCell>
                          <div className="h-10 w-10 relative overflow-hidden rounded-md bg-white/5">
                            {i.image ? (
                              <Image
                                fill
                                alt={i.displayName}
                                className="object-cover"
                                sizes="40px"
                                src={i.image}
                              />
                            ) : (
                              <div className="h-full w-full grid place-items-center text-white/40 text-xs">
                                N/A
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-white font-medium">{i.displayName}</span>
                            {i.chroma && (
                              <Chip className="bg-white/10 text-white/70" size="sm" variant="flat">
                                CHROMA
                              </Chip>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-white/80">{i.type || '-'}</span>
                        </TableCell>
                        <TableCell>
                          {i.chroma ? (
                            <div
                              className="inline-flex rounded-xl bg-opacity-50 p-[1px]"
                              style={{
                                background:
                                  'linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)',
                              }}
                            >
                              <Chip
                                className="text-white bg-[#0B0F17]/70"
                                size="sm"
                                style={{ border: '1px solid transparent' }}
                                variant="flat"
                              >
                                {i.rarity || '-'}
                              </Chip>
                            </div>
                          ) : (
                            <Chip
                              className="text-white ring-1"
                              size="sm"
                              style={
                                {
                                  background: gradient,
                                  '--tw-ring-color': hexToRgba(color, 5),
                                  //border: `1px solid ${hexToRgba(color, 0.3)}`,
                                } as React.CSSProperties
                              }
                              variant="flat"
                            >
                              {i.rarity || '—'}
                            </Chip>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="text-white">
                            {formatPrice(i.currentPrices?.sellPrice)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="text-white">
                            {formatPrice(i.currentPrices?.buyPrice)}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Suspense>
          </CardBody>
        </Card>

        <div className="flex items-center justify-between gap-3 text-xs text-white/60">
          <div>
            Showing {(page - 1) * pageSize + (paged.length > 0 ? 1 : 0)}–
            {(page - 1) * pageSize + paged.length} of {filtered.length} items
          </div>
          <div className="flex items-center gap-3">
            <Select
              disallowEmptySelection
              aria-label="Rows per page"
              className="w-36"
              classNames={{
                trigger:
                  'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white',
                value: 'text-white',
                popoverContent: 'bg-[#0B0F17] border border-[#FFFFFF12]',
              }}
              selectedKeys={new Set([String(pageSize)])}
              selectionMode="single"
              variant="bordered"
              onSelectionChange={(keys) => {
                const first = Array.from(keys as Set<string | number>)[0];
                const v = parseInt(String(first ?? pageSize), 10);
                setPageSize(Number.isFinite(v) ? v : 50);
              }}
            >
              {[25, 50, 100].map((n) => (
                <SelectItem key={String(n)}>{n} rows</SelectItem>
              ))}
            </Select>
            <Pagination
              showShadow
              color="primary"
              page={page}
              total={pageCount}
              onChange={setPage}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
