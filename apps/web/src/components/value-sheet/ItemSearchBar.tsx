"use client";

import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import {
  ArrowLeftIcon,
  CaretRightIcon,
  MagnifyingGlassIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import { Link, useRouter } from "@web/src/i18n/navigation";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { itemSlug, rarityHex } from "./utils";

const MAX_RESULTS = 8;

type Item = ItemDetailsQuantityResponseDto;

function fullName(item: Item) {
  return item.chroma ? `Chroma ${item.displayName}` : item.displayName;
}

function marketPrice(item: Item) {
  return new Decimal(item.currentPrices?.marketPrice ?? 0);
}

function searchItems(items: Item[], query: string): Item[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return items
    .filter((i) => fullName(i).toLowerCase().includes(q))
    .sort((a, b) => marketPrice(b).comparedTo(marketPrice(a)))
    .slice(0, MAX_RESULTS);
}

type Props = {
  items: Item[];
};

export default function ItemSearchBar({ items }: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.DETAIL_PAGE");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchItems(items, query), [items, query]);
  const showDropdown = isOpen && query.trim().length > 0;
  const hasResults = results.length > 0;

  function close() {
    setIsOpen(false);
    setQuery("");
  }

  function navigateToItem(item: Item) {
    close();
    router.push({
      pathname: "/mm2-values/[slug]",
      params: { slug: itemSlug(item.displayName, item.chroma) },
    });
  }

  useEffect(() => {
    function onPointer(e: MouseEvent | TouchEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
    };
  }, []);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setIsOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!showDropdown || !hasResults) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => (h + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[highlight];
      if (target) navigateToItem(target);
    }
  }

  return (
    <div ref={containerRef} className="relative flex items-center gap-2">
      <Link
        href="/mm2-values"
        aria-label={t("BACK")}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/8 bg-white/5 text-white/70 transition-colors hover:border-white/15 hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <ArrowLeftIcon size={16} weight="bold" />
      </Link>

      <div className="relative flex-1">
        <div
          className={cn(
            "flex h-10 items-center gap-2 rounded-xl border bg-white/5 px-3 transition-colors",
            isOpen
              ? "border-yellow-400/50 ring-2 ring-yellow-400/20"
              : "border-white/8 hover:border-white/15",
          )}
        >
          <MagnifyingGlassIcon size={16} className="text-white/40" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            value={query}
            placeholder={t("SEARCH_PLACEHOLDER")}
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            aria-controls={"item-search-listbox"}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
              setHighlight(0);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={onKeyDown}
            className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
          />
        </div>

        {showDropdown && (
          <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-white/8 bg-overlay shadow-2xl">
            {hasResults ? (
              <ul
                id={"item-search-listbox"}
                className="max-h-80 divide-y divide-white/8 overflow-y-auto"
              >
                {results.map((item, idx) => (
                  <SearchResultRow
                    key={item.id}
                    item={item}
                    highlighted={idx === highlight}
                    onHover={() => setHighlight(idx)}
                    onSelect={close}
                  />
                ))}
              </ul>
            ) : (
              <div className="flex h-20 items-center justify-center text-xs text-white/50">
                {t("SEARCH_EMPTY")}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SearchResultRow({
  item,
  highlighted,
  onHover,
  onSelect,
}: {
  item: Item;
  highlighted: boolean;
  onHover: () => void;
  onSelect: () => void;
}) {
  const name = fullName(item);
  const color = rarityHex(item.rarity, item.chroma);
  const price = marketPrice(item).toNumber();

  return (
    <li>
      <Link
        href={{
          pathname: "/mm2-values/[slug]",
          params: { slug: itemSlug(item.displayName, item.chroma) },
        }}
        onClick={onSelect}
        onMouseEnter={onHover}
        className={cn(
          "flex items-center gap-3 px-4 py-3 transition-colors",
          highlighted && "bg-white/5",
        )}
      >
        <div className="relative h-10 w-10 shrink-0">
          {item.image ? (
            <Image
              fill
              unoptimized
              alt={name}
              sizes="40px"
              src={item.image}
              className="object-contain"
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-[10px] text-white/40">
              N/A
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className="truncate text-xs font-bold uppercase tracking-wide"
            style={{ color }}
          >
            {name}
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-white tabular-nums">
            <TrendUpIcon size={12} weight="fill" className="text-yellow-400" />
            {price.toLocaleString()}
          </div>
        </div>
        <CaretRightIcon size={14} className="shrink-0 text-white/40" />
      </Link>
    </li>
  );
}
