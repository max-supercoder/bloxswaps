'use client';

import { Input, Select, SelectItem } from '@heroui/react';
import { useTranslations } from 'next-intl';

export type SortKey = 'name' | 'market';
export type SortDir = 'asc' | 'desc';

type Props = {
  query: string;
  types: string[];
  rarities: string[];
  selectedType: string | null;
  selectedRarity: string | null;
  sort: SortKey;
  dir: SortDir;
  onQueryChange: (q: string) => void;
  onTypeChange: (t: string | null) => void;
  onRarityChange: (r: string | null) => void;
  onSortChange: (s: SortKey) => void;
  onDirChange: (d: SortDir) => void;
};

export default function FiltersBar(props: Props) {
  const {
    query,
    types,
    rarities,
    selectedType,
    selectedRarity,
    sort,
    dir,
    onQueryChange,
    onTypeChange,
    onRarityChange,
    onSortChange,
    onDirChange,
  } = props;

  const t = useTranslations('PAGES.PRICES');

  return (
    <div className="flex items-end flex-wrap gap-3">
      <Input
        aria-label={t('FILTERS.SEARCH_PLACEHOLDER')}
        className="w-full sm:w-72"
        classNames={{
          base: 'h-10',
          mainWrapper: 'h-10',
          inputWrapper:
            'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus=true]:border-[#ea384d80] shadow-none',
          input: 'text-white placeholder:text-white/40 border-none',
        }}
        placeholder={t('FILTERS.SEARCH_PLACEHOLDER')}
        value={query}
        variant="bordered"
        onValueChange={onQueryChange}
      />

      <Select
        aria-label={t('FILTERS.RARITY')}
        className="w-full sm:w-40"
        classNames={{
          trigger:
            'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white',
          value: 'text-white',
          listbox: 'text-white',
          popoverContent: 'bg-[#0B0F17] border border-[#FFFFFF12]',
        }}
        placeholder={t('FILTERS.RARITY')}
        selectedKeys={selectedRarity ? [selectedRarity] : []}
        selectionMode="single"
        variant="bordered"
        onChange={(e) => onRarityChange(e.target.value || null)}
      >
        {rarities.map((r) => (
          <SelectItem key={r}>{r}</SelectItem>
        ))}
      </Select>

      <Select
        aria-label={t('FILTERS.TYPE')}
        className="w-full sm:w-40"
        classNames={{
          trigger:
            'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white',
          value: 'text-white',
          listbox: 'text-white',
          popoverContent: 'bg-[#0B0F17] border border-[#FFFFFF12]',
        }}
        placeholder={t('FILTERS.TYPE')}
        selectedKeys={selectedType ? [selectedType] : []}
        selectionMode="single"
        variant="bordered"
        onChange={(e) => onTypeChange(e.target.value || null)}
      >
        {types.map((t) => (
          <SelectItem key={t}>{t}</SelectItem>
        ))}
      </Select>

      <Select
        aria-label={t('FILTERS.SORT')}
        className="w-full sm:w-44"
        classNames={{
          trigger:
            'h-10 rounded-md bg-[#191D29B3] border border-[#FFFFFF14] data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80] text-white',
          value: 'text-white',
          listbox: 'text-white',
          popoverContent: 'bg-[#0B0F17] border border-[#FFFFFF12]',
        }}
        placeholder={t('FILTERS.SORT')}
        selectedKeys={[`${sort}:${dir}`]}
        selectionMode="single"
        variant="bordered"
        onChange={(e) => {
          const v = e.target.value as string;
          const [s, d] = (v || '').split(':') as [SortKey, SortDir];
          if (s) onSortChange(s);
          if (d === 'asc' || d === 'desc') onDirChange(d);
        }}
      >
        <SelectItem key="market:desc">{t('SORT.MARKET_DESC')}</SelectItem>
        <SelectItem key="market:asc">{t('SORT.MARKET_ASC')}</SelectItem>
        <SelectItem key="name:asc">{t('SORT.NAME_ASC')}</SelectItem>
        <SelectItem key="name:desc">{t('SORT.NAME_DESC')}</SelectItem>
      </Select>
    </div>
  );
}
