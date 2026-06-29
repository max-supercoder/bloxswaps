"use client";

import { PRICE_SPREAD } from "@bloxswaps/common";
import type { ItemDetails } from "@bloxswaps/database";
import type {
  ItemDetailsQuantityResponseDto,
  SettingRequestResponseDto,
} from "@bloxswaps/dto";
import { Button, Card, SearchField, Spinner, Switch } from "@heroui/react";
import {
  ArrowCounterClockwiseIcon,
  CurrencyCircleDollarIcon,
  PercentIcon,
  SparkleIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import {
  adminItemKeys,
  useAdminItemsQuery,
} from "@web/src/hooks/admin/useAdminItemsQuery";
import {
  useCreatePrice,
  useRescrapePrices,
  useUpdateManualPrice,
  useUpdateSpread,
  useUpdateStockLimit,
} from "@web/src/hooks/admin/useAdminMutations";
import { useAdminSettings } from "@web/src/hooks/admin/useAdminSettingsQuery";
import { motion } from "motion/react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";

const INPUT_CLASSNAME =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70";

function calcBuySell(
  // market is the Price.marketPrice Decimal column passed as a number
  market: number,
  spread: SettingRequestResponseDto["price.spread"],
) {
  const half = spread / 2;
  return {
    buy: +(market * (1 - half)).toFixed(2),
    sell: +(market * (1 + half)).toFixed(2),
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

function SpreadManager({
  currentSpread,
}: {
  currentSpread: SettingRequestResponseDto["price.spread"];
}) {
  const updateSpread = useUpdateSpread();
  const currentPercent = Number((currentSpread * 100).toFixed(2));
  const [percent, setPercent] = useState(String(currentPercent));

  const parsed = parseFloat(percent);
  const isValid = !Number.isNaN(parsed) && parsed >= 0 && parsed <= 100;
  const isUnchanged = isValid && parsed === currentPercent;

  const handleSave = () => {
    if (!isValid || isUnchanged) return;
    updateSpread.mutate(Number((parsed / 100).toFixed(4)));
  };

  return (
    <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-linear-to-r from-accent/20 to-[#D31027]/20 p-2">
            <PercentIcon className="text-accent" size={20} />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">Price Spread</h3>
            <p className="text-sm text-gray-400">
              The margin applied around each item's market price when scraping.
              Buy sits {(parsed / 2 || 0).toFixed(2)}% below market, sell{" "}
              {(parsed / 2 || 0).toFixed(2)}% above.
            </p>
          </div>
        </div>

        <div className="flex items-end gap-3">
          <div className="flex-1">
            <NumberField
              label="Spread (%)"
              max="100"
              min="0"
              placeholder="5"
              step="0.01"
              value={percent}
              onChange={setPercent}
            />
          </div>

          <Button
            className="h-11 border border-accent/30 bg-linear-to-r from-accent to-red-600 font-medium text-white shadow-lg transition-all hover:shadow-accent/30"
            isDisabled={!isValid || isUnchanged}
            isPending={updateSpread.isPending}
            onPress={handleSave}
          >
            {({ isPending }) => (isPending ? "Saving..." : "Save Spread")}
          </Button>
        </div>

        <p className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
          A new spread only applies the next time prices are scraped. Use
          Rescrape Prices below to apply it now. Locked items keep their manual
          prices and are unaffected.
        </p>
      </div>
    </Card>
  );
}

export default function PriceManagement() {
  const rescrapePrices = useRescrapePrices();
  const updateManualPrice = useUpdateManualPrice();
  const updateStockLimit = useUpdateStockLimit();
  const createPrice = useCreatePrice();
  const queryClient = useQueryClient();

  const { data: settingsData, isPending: isLoadingSettings } =
    useAdminSettings();
  const spread = settingsData?.["price.spread"] ?? PRICE_SPREAD;

  const { data: items, isPending: isLoadingItems } = useAdminItemsQuery();

  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] =
    useState<ItemDetailsQuantityResponseDto | null>(null);
  const [marketPrice, setMarketPrice] = useState("");
  const [buyPrice, setBuyPrice] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [demand, setDemand] = useState("");
  const [stockLimit, setStockLimit] = useState("");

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

  const handleSelectItem = (item: ItemDetailsQuantityResponseDto) => {
    setSelectedItem(item);
    setStockLimit(String(item.stockLimit));

    const currentPrices = item.currentPrices;
    setMarketPrice(
      currentPrices?.marketPrice != null
        ? String(currentPrices.marketPrice)
        : "",
    );
    setBuyPrice(
      currentPrices?.buyPrice != null ? String(currentPrices.buyPrice) : "",
    );
    setSellPrice(
      currentPrices?.sellPrice != null ? String(currentPrices.sellPrice) : "",
    );
    setDemand(
      currentPrices?.demand != null ? String(currentPrices.demand) : "",
    );
  };

  const handleMarketPriceChange = (value: string) => {
    setMarketPrice(value);
    const num = parseFloat(value);
    if (!Number.isNaN(num) && num > 0) {
      const { buy, sell } = calcBuySell(num, spread);
      setBuyPrice(String(buy));
      setSellPrice(String(sell));
    }
  };

  const handleBuyPriceChange = (value: string) => {
    setBuyPrice(value);
    const num = parseFloat(value);
    if (!Number.isNaN(num) && num > 0) {
      setSellPrice(String(+(num * (1 + spread)).toFixed(2)));
    }
  };

  const handleToggleManualPrice = (checked: ItemDetails["manualPrice"]) => {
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

  const parsedStockLimit = parseInt(stockLimit, 10);
  const isStockLimitValid =
    Number.isInteger(parsedStockLimit) && parsedStockLimit >= 0;
  const isStockLimitUnchanged =
    selectedItem != null &&
    isStockLimitValid &&
    parsedStockLimit === selectedItem.stockLimit;

  const handleSaveStockLimit = () => {
    if (!selectedItem || !isStockLimitValid || isStockLimitUnchanged) return;

    updateStockLimit.mutate(
      { itemDetailsId: selectedItem.id, stockLimit: parsedStockLimit },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: adminItemKeys.all });
          setSelectedItem((previous) =>
            previous ? { ...previous, stockLimit: parsedStockLimit } : null,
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
      parsedMarketPrice <= 0 ||
      parsedBuyPrice <= 0 ||
      parsedSellPrice <= 0 ||
      parsedDemand <= 0
    ) {
      return;
    }

    if (parsedSellPrice < parsedBuyPrice) return;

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

  const isSellBelowBuy =
    parseFloat(sellPrice) > 0 &&
    parseFloat(buyPrice) > 0 &&
    parseFloat(sellPrice) < parseFloat(buyPrice);

  const isFormValid =
    selectedItem != null &&
    parseFloat(marketPrice) > 0 &&
    parseFloat(buyPrice) > 0 &&
    parseFloat(sellPrice) > 0 &&
    parseInt(demand, 10) > 0 &&
    !isSellBelowBuy;

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        {isLoadingSettings ? (
          <Card className="flex items-center justify-center border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
            <Spinner color="current" size="sm" />
            <span className="ml-3 text-sm text-gray-400">
              Loading spread...
            </span>
          </Card>
        ) : (
          <SpreadManager key={spread} currentSpread={spread} />
        )}
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-linear-to-r from-accent/20 to-[#D31027]/20 p-2">
                <SparkleIcon className="text-accent" size={20} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Scrape Prices
                </h3>
                <p className="text-sm text-gray-400">
                  Refresh market values for every item. Items with their price
                  locked (see below) are skipped.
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
        <Card className="border border-border/50 bg-overlay p-6 shadow-2xl shadow-black/30">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-lg bg-linear-to-r from-accent/20 to-[#D31027]/20 p-2">
              <TagIcon className="text-accent" size={20} />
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
                <SearchField.Group className="flex h-11 items-center rounded-md border border-border/50 bg-background transition-colors focus-within:border-accent/70">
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

              <div className="max-h-[420px] overflow-y-auto rounded-md border border-border/40 bg-background scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[#1A1A1D]">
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
                      className={`flex w-full items-center gap-3 border-b border-border/20 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-surface/30 ${
                        selectedItem?.id === item.id
                          ? "border-l-2 border-l-accent bg-surface/40"
                          : ""
                      }`}
                      type="button"
                      onClick={() => handleSelectItem(item)}
                    >
                      {item.image ? (
                        <Image
                          alt={item.displayName}
                          className="rounded bg-overlay object-contain"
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
                              LOCKED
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
                  <div className="rounded-md border border-border/40 bg-background p-4">
                    <div className="flex items-center gap-3">
                      {selectedItem.image ? (
                        <Image
                          alt={selectedItem.displayName}
                          className="rounded bg-overlay object-contain"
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
                        <div className="rounded bg-overlay p-2.5 text-center">
                          <div className="mb-1 text-[10px] uppercase tracking-wider text-gray-500">
                            Market
                          </div>
                          <div className="text-sm font-medium text-white">
                            {Number(selectedItem.currentPrices.marketPrice)}
                          </div>
                        </div>
                        <div className="rounded bg-overlay p-2.5 text-center">
                          <div className="mb-1 text-[10px] uppercase tracking-wider text-gray-500">
                            Buy
                          </div>
                          <div className="text-sm font-medium text-emerald-400">
                            {Number(selectedItem.currentPrices.buyPrice)}
                          </div>
                        </div>
                        <div className="rounded bg-overlay p-2.5 text-center">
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

                  <div className="rounded-md border border-border/40 bg-background p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="mb-1 inline-flex items-center gap-1.5 rounded bg-overlay px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                          <span>Step 1</span>
                        </div>
                        <h4 className="text-sm font-medium text-white">
                          Lock price from auto-scrapes
                        </h4>
                        <p className="mt-0.5 text-xs text-gray-400">
                          {selectedItem.manualPrice
                            ? "Locked. This item's price stays exactly as you set it - auto-scrapes skip it."
                            : "Unlocked. The next auto-scrape will overwrite this item's price."}
                        </p>
                      </div>

                      <Switch
                        aria-label="Lock price from auto-scrapes"
                        isDisabled={updateManualPrice.isPending}
                        isSelected={selectedItem.manualPrice}
                        size="sm"
                        onChange={handleToggleManualPrice}
                      >
                        {({ isSelected }) => (
                          <Switch.Control
                            className={`border border-white/10 bg-surface transition-colors ${isSelected ? "border-amber-400/40 bg-amber-500" : ""}`}
                          >
                            <Switch.Thumb className="bg-white shadow-md" />
                          </Switch.Control>
                        )}
                      </Switch>
                    </div>
                  </div>

                  <div className="space-y-4 rounded-md border border-border/40 bg-background p-4">
                    <div>
                      <div className="mb-1 inline-flex items-center gap-1.5 rounded bg-overlay px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                        <span>Step 2</span>
                      </div>
                      <h4 className="text-sm font-medium text-white">
                        Set new price values
                      </h4>
                      <p className="mt-0.5 text-xs text-gray-400">
                        Saves a new price record for this item. Editing market
                        updates buy & sell; editing buy updates sell. Edit sell
                        last to keep it independent.
                      </p>
                      {!selectedItem.manualPrice ? (
                        <p className="mt-2 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
                          Price is unlocked. The next auto-scrape will overwrite
                          these values - turn on "Lock price" above to keep
                          them.
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-3">
                      <NumberField
                        label="Market Price"
                        placeholder="0.00"
                        step="0.01"
                        value={marketPrice}
                        onChange={handleMarketPriceChange}
                      />

                      <div className="grid grid-cols-2 gap-3">
                        <NumberField
                          label="Buy Price"
                          placeholder="0.00"
                          step="0.01"
                          value={buyPrice}
                          onChange={handleBuyPriceChange}
                        />
                        <NumberField
                          label="Sell Price"
                          placeholder="0.00"
                          step="0.01"
                          value={sellPrice}
                          onChange={setSellPrice}
                        />
                      </div>

                      {isSellBelowBuy ? (
                        <p className="rounded border border-accent/30 bg-accent/10 px-2.5 py-1.5 text-[11px] text-accent">
                          Sell price can't be lower than the buy price.
                        </p>
                      ) : null}

                      <NumberField
                        label="Demand"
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

                  <div className="space-y-4 rounded-md border border-border/40 bg-background p-4">
                    <div>
                      <h4 className="text-sm font-medium text-white">
                        Stock Limit
                      </h4>
                      <p className="mt-0.5 text-xs text-gray-400">
                        The maximum quantity of this item the site will hold.
                        Users can't deposit past this cap. Applies to new trades
                        immediately.
                      </p>
                    </div>

                    <div className="flex items-end gap-3">
                      <div className="flex-1">
                        <NumberField
                          label="Stock Limit"
                          min="0"
                          placeholder="189"
                          step="1"
                          value={stockLimit}
                          onChange={setStockLimit}
                        />
                      </div>

                      <Button
                        className="h-11 border border-accent/30 bg-linear-to-r from-accent to-red-600 font-medium text-white shadow-lg transition-all hover:shadow-accent/30"
                        isDisabled={!isStockLimitValid || isStockLimitUnchanged}
                        isPending={updateStockLimit.isPending}
                        onPress={handleSaveStockLimit}
                      >
                        {({ isPending }) =>
                          isPending ? "Saving..." : "Save Stock"
                        }
                      </Button>
                    </div>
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
