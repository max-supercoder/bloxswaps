"use client";

import { ListBox, SearchField, Select } from "@heroui/react";
import { useTranslations } from "next-intl";

import type { Key } from "react";

const formatEnumLabel = (value: string) =>
  value
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
export type SortKey = "name" | "market" | "demand";
export type SortDir = "asc" | "desc";

type Props = {
  query: string;
  types: string[];
  rarities: string[];
  selectedType: string | null;
  selectedRarities: string[];
  sort: SortKey;
  dir: SortDir;
  onQueryChange: (q: string) => void;
  onTypeChange: (t: string | null) => void;
  onRarityChange: (r: string[]) => void;
  onSortChange: (s: SortKey) => void;
  onDirChange: (d: SortDir) => void;
};

export default function FiltersBar(props: Props) {
  const {
    query,
    types,
    rarities,
    selectedType,
    selectedRarities,
    sort,
    dir,
    onQueryChange,
    onTypeChange,
    onRarityChange,
    onSortChange,
    onDirChange,
  } = props;

  const t = useTranslations("PAGES.VALUE_SHEET");

  const handleRarityChange = (keys: Key | Key[] | null) => {
    const selectedKeys = Array.isArray(keys) ? keys : keys ? [keys] : [];
    const normalized = new Set(selectedKeys.map((key) => String(key)));
    const values = rarities.filter((r) => normalized.has(r));
    onRarityChange(values);
  };

  const selectTriggerClassName =
    "flex h-10 items-center rounded-md border border-[#FFFFFF14] bg-[#191D29B3] text-white transition-colors data-[hover=true]:border-[#FFFFFF26] data-[focus-visible=true]:ring-0 data-[focus=true]:border-[#ea384d80]";
  const selectValueClassName = "text-white";
  const selectIndicatorClassName = "text-white/60";
  const selectPopoverClassName =
    "border border-[#FFFFFF12] bg-[#0B0F17] text-white";
  const listBoxClassName = "text-white";

  return (
    <div className="flex items-end flex-wrap gap-3">
      <div className="w-full sm:w-72">
        <SearchField
          aria-label={t("FILTERS.SEARCH_PLACEHOLDER")}
          value={query}
          onChange={onQueryChange}
        >
          <SearchField.Group className="flex h-10 items-center rounded-md border border-[#FFFFFF14] bg-[#191D29B3] transition-colors focus-within:border-[#ea384d80]">
            <SearchField.SearchIcon className="ms-3 h-4 w-4 text-white/40" />
            <SearchField.Input
              className="min-w-0 flex-1 bg-transparent px-3 text-[14px] text-white placeholder:text-white/40 outline-none md:text-[16px]"
              placeholder={t("FILTERS.SEARCH_PLACEHOLDER")}
            />
            {query ? (
              <SearchField.ClearButton
                aria-label="Clear search"
                className="me-2 h-6 w-6 rounded text-white/50 transition-colors hover:text-white"
                onPress={() => onQueryChange("")}
              />
            ) : null}
          </SearchField.Group>
        </SearchField>
      </div>

      <Select
        fullWidth
        aria-label={t("FILTERS.RARITY")}
        className="w-full sm:w-52"
        placeholder={t("FILTERS.RARITY")}
        selectionMode="multiple"
        value={selectedRarities}
        variant="secondary"
        onChange={handleRarityChange}
      >
        <Select.Trigger className={selectTriggerClassName}>
          <Select.Value className={selectValueClassName} />
          <Select.Indicator className={selectIndicatorClassName} />
        </Select.Trigger>
        <Select.Popover className={selectPopoverClassName}>
          <ListBox className={listBoxClassName}>
            {rarities.map((r) => (
              <ListBox.Item key={r} id={r} textValue={formatEnumLabel(r)}>
                {formatEnumLabel(r)}
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <Select
        fullWidth
        aria-label={t("FILTERS.TYPE")}
        className="w-full sm:w-40"
        placeholder={t("FILTERS.TYPE")}
        value={selectedType}
        selectionMode="single"
        variant="secondary"
        onChange={(key) => {
          const selectedKey = Array.isArray(key) ? key[0] : key;
          onTypeChange(selectedKey ? String(selectedKey) : null);
        }}
      >
        <Select.Trigger className={selectTriggerClassName}>
          <Select.Value className={selectValueClassName} />
          <Select.Indicator className={selectIndicatorClassName} />
        </Select.Trigger>
        <Select.Popover className={selectPopoverClassName}>
          <ListBox className={listBoxClassName}>
            {types.map((tp) => (
              <ListBox.Item key={tp} id={tp} textValue={tp}>
                {tp}
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <Select
        aria-label={t("FILTERS.SORT")}
        className="w-full sm:w-44"
        placeholder={t("FILTERS.SORT")}
        value={`${sort}:${dir}`}
        selectionMode="single"
        variant="secondary"
        onChange={(key) => {
          const selectedKey = Array.isArray(key) ? key[0] : key;
          const v = String(selectedKey ?? "");
          const [s, d] = v.split(":") as [SortKey, SortDir];
          if (s) onSortChange(s);
          if (d === "asc" || d === "desc") onDirChange(d);
        }}
      >
        <Select.Trigger className={selectTriggerClassName}>
          <Select.Value className={selectValueClassName} />
          <Select.Indicator className={selectIndicatorClassName} />
        </Select.Trigger>
        <Select.Popover className={selectPopoverClassName}>
          <ListBox className={listBoxClassName}>
            <ListBox.Item id="market:desc" textValue={t("SORT.MARKET_DESC")}>
              {t("SORT.MARKET_DESC")}
            </ListBox.Item>
            <ListBox.Item id="market:asc" textValue={t("SORT.MARKET_ASC")}>
              {t("SORT.MARKET_ASC")}
            </ListBox.Item>
            <ListBox.Item id="demand:desc" textValue={t("SORT.DEMAND_DESC")}>
              {t("SORT.DEMAND_DESC")}
            </ListBox.Item>
            <ListBox.Item id="demand:asc" textValue={t("SORT.DEMAND_ASC")}>
              {t("SORT.DEMAND_ASC")}
            </ListBox.Item>
            <ListBox.Item id="name:asc" textValue={t("SORT.NAME_ASC")}>
              {t("SORT.NAME_ASC")}
            </ListBox.Item>
            <ListBox.Item id="name:desc" textValue={t("SORT.NAME_DESC")}>
              {t("SORT.NAME_DESC")}
            </ListBox.Item>
          </ListBox>
        </Select.Popover>
      </Select>
    </div>
  );
}
