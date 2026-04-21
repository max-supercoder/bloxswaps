"use client";

import { Button, Card, SearchField, Spinner, Switch } from "@heroui/react";
import {
  ArrowCounterClockwiseIcon,
  CurrencyCircleDollarIcon,
  SparkleIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import type { InventoryItem } from "@web/src/@types/api.responses";
import { useAdminItemsQuery } from "@web/src/hooks/admin/useAdminItemsQuery";
import {
  useCreatePrice,
  useRescrapePrices,
  useUpdateManualPrice,
} from "@web/src/hooks/admin/useAdminMutations";
import { motion } from "motion/react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";

const PRICE_SPREAD = 0.05;
const INPUT_CLASSNAME =
  "w-full rounded-md border border-[#1A1A1D]/50 bg-[#060607] px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70";

function calcBuySell(market: number) {
  const half = PRICE_SPREAD / 2;

  return {
    buy: Math.max(1, +(market * (1 - half)).toFixed(2)),
    sell: Math.max(2, +(market * (1 + half)).toFixed(2)),
  };
}

interface NumberFieldProps {
  description?: string;
  label: string;
  max?: string;
  min?: string;
  placeholder: string;
  step?: string;
  value: string;
  onChange: (value: string) => void;
}

function NumberField({
  description,
  label,
  max,
  min,
  placeholder,
  step,
  value,
  onChange,
}: NumberFieldProps) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-bold text-white">{label}</span>
      <input
        className={INPUT_CLASSNAME}
        max={max}
        min={min}
        placeholder={placeholder}
        step={step}
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {description ? (
        <span className="text-xs text-gray-400">{description}</span>
      ) : null}
    </label>
  );
}

export default function PriceManagement() {
  const rescrapePrices = useRescrapePrices();
  const updateManualPrice = useUpdateManualPrice();
  const createPrice = useCreatePrice();
  const queryClient = useQueryClient();

  const { data: items, isPending: isLoadingItems } = useAdminItemsQuery();

  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [marketPrice, setMarketPrice] = useState("");
  const [buyPrice, setBuyPrice] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [demand, setDemand] = useState("");

  const filteredItems = useMemo(() => {
    if (!items) return [];

    const query = search.toLowerCase().trim();
    if (!query) return items;

    return items.filter(
      (item) =>
        item.displayName.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query) ||
        item.rarity.toLowerCase().includes(query),
    );
  }, [items, search]);

  const handleSelectItem = (item: InventoryItem) => {
    setSelectedItem(item);

    const currentPrices = item.currentPrices;
    if (!currentPrices) {
      setMarketPrice("");
      setBuyPrice("");
      setSellPrice("");
      setDemand("");
      return;
    }

    setMarketPrice(String(currentPrices.marketPrice ?? ""));

    const derived = calcBuySell(Number(currentPrices.marketPrice ?? 0));
    setBuyPrice(String(currentPrices.buyPrice ?? derived.buy));
    setSellPrice(String(currentPrices.sellPrice ?? derived.sell));
    setDemand(String(currentPrices.demand ?? ""));
  };

  const handleMarketPriceChange = (value: string) => {
    setMarketPrice(value);

    const numericValue = parseFloat(value);
    if (Number.isNaN(numericValue) || numericValue <= 0) {
      return;
    }

    const { buy, sell } = calcBuySell(numericValue);
    setBuyPrice(String(buy));
    setSellPrice(String(sell));
  };

  const handleBuyPriceChange = (value: string) => {
    setBuyPrice(value);
    const num = parseFloat(value);
    if (!Number.isNaN(num) && num > 0)
      setSellPrice(String(Math.max(2, +(num * (1 + PRICE_SPREAD)).toFixed(2))));
  };

  const handleSellPriceChange = (value: string) => {
    setSellPrice(value);
    const num = parseFloat(value);
    if (!Number.isNaN(num) && num > 0)
      setBuyPrice(String(Math.max(1, +(num / (1 + PRICE_SPREAD)).toFixed(2))));
  };

  const handleToggleManualPrice = (checked: boolean) => {
    if (!selectedItem) return;

    updateManualPrice.mutate(
      { itemDetailsId: selectedItem.id, manualPrice: checked },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["adminItems"] });
          setSelectedItem((previous) =>
            previous ? { ...previous, manualPrice: checked } : null,
          );
        },
      },
    );
  };

  const handleCreatePrice = () => {
    if (!selectedItem) return;

    const parsedMarketPrice = parseFloat(marketPrice);
    const parsedBuyPrice = parseFloat(buyPrice);
    const parsedSellPrice = parseFloat(sellPrice);
    const parsedDemand = parseInt(demand, 10);

    if (
      Number.isNaN(parsedMarketPrice) ||
      Number.isNaN(parsedBuyPrice) ||
      Number.isNaN(parsedSellPrice) ||
      Number.isNaN(parsedDemand)
    ) {
      return;
    }

    if (
      parsedMarketPrice < 1 ||
      parsedBuyPrice < 1 ||
      parsedSellPrice < 2 ||
      parsedDemand < 1
    ) {
      return;
    }

    createPrice.mutate(
      {
        itemDetailsId: selectedItem.id,
        marketPrice: parsedMarketPrice,
        buyPrice: parsedBuyPrice,
        sellPrice: parsedSellPrice,
        demand: parsedDemand,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["adminItems"] });
        },
      },
    );
  };

  const isFormValid =
    selectedItem != null &&
    parseFloat(marketPrice) >= 1 &&
    parseFloat(buyPrice) >= 1 &&
    parseFloat(sellPrice) >= 2 &&
    parseInt(demand, 10) >= 1;

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-[#1A1A1D]/50 bg-[#0A0A0B] p-6 shadow-2xl shadow-black/30">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 p-2">
                <SparkleIcon className="text-[#EA384D]" size={20} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Scrape Prices
                </h3>
                <p className="text-sm text-gray-400">
                  Trigger a fresh scrape of item values. Items with manual
                  pricing enabled will be skipped.
                </p>
              </div>
            </div>

            <Button
              className="h-11 border border-accent/30 bg-linear-to-r from-accent to-red-600 font-medium text-white shadow-lg transition-all hover:shadow-accent/30"
              isPending={rescrapePrices.isPending}
              onPress={() => rescrapePrices.mutate()}
            >
              {({ isPending }) => (
                <>
                  {isPending ? null : <ArrowCounterClockwiseIcon size={18} />}
                  {isPending ? "Rescraping..." : "Rescrape Prices"}
                </>
              )}
            </Button>
          </div>
        </Card>
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-[#1A1A1D]/50 bg-[#0A0A0B] p-6 shadow-2xl shadow-black/30">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-lg bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 p-2">
              <TagIcon className="text-[#EA384D]" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">
                Item Price Management
              </h3>
              <p className="text-sm text-gray-400">
                Override prices or toggle manual pricing per item
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <SearchField
                aria-label="Search items by name, type, or rarity"
                className="w-full"
                fullWidth
                value={search}
                variant="secondary"
                onChange={setSearch}
              >
                <SearchField.Group className="flex h-11 items-center rounded-md border border-[#1A1A1D]/50 bg-[#060607] transition-colors focus-within:border-accent/70">
                  <SearchField.SearchIcon className="ms-3 h-4 w-4 text-gray-500" />
                  <SearchField.Input
                    className="min-w-0 flex-1 bg-transparent px-3 text-xs text-white placeholder:text-gray-500/70 outline-none"
                    placeholder="Search items by name, type, or rarity..."
                  />
                  {search ? (
                    <SearchField.ClearButton
                      aria-label="Clear search"
                      className="me-2 h-6 w-6 rounded text-gray-400 transition-colors hover:text-white"
                      onPress={() => setSearch("")}
                    />
                  ) : null}
                </SearchField.Group>
              </SearchField>

              <div className="max-h-[420px] overflow-y-auto rounded-md border border-[#1A1A1D]/40 bg-[#060607] scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[#1A1A1D]">
                {isLoadingItems ? (
                  <div className="flex items-center justify-center py-12">
                    <Spinner color="current" size="sm" />
                    <span className="ml-3 text-sm text-gray-400">
                      Loading items...
                    </span>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="py-12 text-center text-sm text-gray-500">
                    {search ? "No items match your search" : "No items found"}
                  </div>
                ) : (
                  filteredItems.map((item) => (
                    <button
                      key={item.id}
                      className={`flex w-full items-center gap-3 border-b border-[#1A1A1D]/20 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-[#1A1A1D]/30 ${
                        selectedItem?.id === item.id
                          ? "border-l-2 border-l-accent bg-[#1A1A1D]/40"
                          : ""
                      }`}
                      type="button"
                      onClick={() => handleSelectItem(item)}
                    >
                      {item.image ? (
                        <Image
                          alt={item.displayName}
                          className="rounded bg-[#0A0A0B] object-contain"
                          height={36}
                          src={item.image}
                          width={36}
                        />
                      ) : null}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-white">
                            {item.displayName}
                          </span>
                          {item.manualPrice ? (
                            <span className="shrink-0 rounded border border-amber-500/30 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                              MANUAL
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-0.5 flex items-center gap-2">
                          <span className="text-[11px] text-gray-500">
                            {item.rarity}
                          </span>
                          <span className="text-[11px] text-gray-600">.</span>
                          <span className="text-[11px] text-gray-500">
                            {item.type}
                          </span>
                          {item.currentPrices ? (
                            <>
                              <span className="text-[11px] text-gray-600">
                                .
                              </span>
                              <span className="text-[11px] text-emerald-400">
                                {Number(item.currentPrices.marketPrice)}
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-5">
              {!selectedItem ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-gray-500">
                  <CurrencyCircleDollarIcon
                    className="mb-3 opacity-30"
                    size={48}
                  />
                  <p className="text-sm">Select an item to manage its price</p>
                </div>
              ) : (
                <>
                  <div className="rounded-md border border-[#1A1A1D]/40 bg-[#060607] p-4">
                    <div className="flex items-center gap-3">
                      {selectedItem.image ? (
                        <Image
                          alt={selectedItem.displayName}
                          className="rounded bg-[#0A0A0B] object-contain"
                          height={48}
                          src={selectedItem.image}
                          width={48}
                        />
                      ) : null}

                      <div>
                        <h4 className="font-semibold text-white">
                          {selectedItem.displayName}
                        </h4>
                        <p className="text-xs text-gray-400">
                          {selectedItem.rarity} . {selectedItem.type}
                          {selectedItem.chroma ? " . Chroma" : ""}
                        </p>
                      </div>
                    </div>

                    {selectedItem.currentPrices ? (
                      <div className="mt-4 grid grid-cols-3 gap-3">
                        <div className="rounded bg-[#0A0A0B] p-2.5 text-center">
                          <div className="mb-1 text-[10px] uppercase tracking-wider text-gray-500">
                            Market
                          </div>
                          <div className="text-sm font-medium text-white">
                            {Number(selectedItem.currentPrices.marketPrice)}
                          </div>
                        </div>
                        <div className="rounded bg-[#0A0A0B] p-2.5 text-center">
                          <div className="mb-1 text-[10px] uppercase tracking-wider text-gray-500">
                            Buy
                          </div>
                          <div className="text-sm font-medium text-emerald-400">
                            {Number(selectedItem.currentPrices.buyPrice)}
                          </div>
                        </div>
                        <div className="rounded bg-[#0A0A0B] p-2.5 text-center">
                          <div className="mb-1 text-[10px] uppercase tracking-wider text-gray-500">
                            Sell
                          </div>
                          <div className="text-sm font-medium text-red-400">
                            {Number(selectedItem.currentPrices.sellPrice)}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-md border border-[#1A1A1D]/40 bg-[#060607] p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h4 className="text-sm font-medium text-white">
                          Manual Pricing
                        </h4>
                        <p className="mt-0.5 text-xs text-gray-400">
                          {selectedItem.manualPrice
                            ? "Scraper will skip this item"
                            : "Price is updated automatically by scrapes"}
                        </p>
                      </div>

                      <Switch
                        aria-label="Toggle manual pricing"
                        isDisabled={updateManualPrice.isPending}
                        isSelected={selectedItem.manualPrice}
                        size="sm"
                        onChange={handleToggleManualPrice}
                      >
                        {({ isSelected }) => (
                          <Switch.Control
                            className={`border border-white/10 bg-[#1A1A1D] transition-colors ${isSelected ? "border-amber-400/40 bg-amber-500" : ""}`}
                          >
                            <Switch.Thumb className="bg-white shadow-md" />
                          </Switch.Control>
                        )}
                      </Switch>
                    </div>
                  </div>

                  <div className="space-y-4 rounded-md border border-[#1A1A1D]/40 bg-[#060607] p-4">
                    <div>
                      <h4 className="text-sm font-medium text-white">
                        Set New Price
                      </h4>
                      <p className="mt-0.5 text-xs text-gray-400">
                        Creates a new price record. Buy and sell values
                        auto-fill from market price but can be overridden.
                      </p>
                    </div>

                    <div className="space-y-3">
                      <NumberField
                        label="Market Price"
                        min="1"
                        placeholder="0.00"
                        step="0.01"
                        value={marketPrice}
                        onChange={handleMarketPriceChange}
                      />

                      <div className="grid grid-cols-2 gap-3">
                        <NumberField
                          description="Min: 1"
                          label="Buy Price"
                          min="1"
                          placeholder="0.00"
                          step="0.01"
                          value={buyPrice}
                          onChange={handleBuyPriceChange}
                        />
                        <NumberField
                          description="Min: 2"
                          label="Sell Price"
                          min="2"
                          placeholder="0.00"
                          step="0.01"
                          value={sellPrice}
                          onChange={handleSellPriceChange}
                        />
                      </div>

                      <NumberField
                        description="1-10 scale"
                        label="Demand"
                        max="10"
                        min="1"
                        placeholder="1"
                        value={demand}
                        onChange={setDemand}
                      />
                    </div>

                    <Button
                      className="h-11 w-full border border-accent/30 bg-linear-to-r from-accent to-red-600 font-medium text-white shadow-lg transition-all hover:shadow-accent/30"
                      isDisabled={!isFormValid}
                      isPending={createPrice.isPending}
                      onPress={handleCreatePrice}
                    >
                      {({ isPending }) => (
                        <>
                          {isPending ? null : (
                            <CurrencyCircleDollarIcon size={18} />
                          )}
                          {isPending ? "Creating..." : "Create Price"}
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
