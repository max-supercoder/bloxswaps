"use client";

import { Button, Card, Input, Spinner, Switch } from "@heroui/react";
import {
  ArrowCounterClockwiseIcon,
  CurrencyCircleDollarIcon,
  MagnifyingGlassIcon,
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
import { motion } from "framer-motion";
import Image from "next/image";
import { useMemo, useState } from "react";
import {
  ADMIN_ANIMATION_VARIANTS,
  ADMIN_INPUT_CLASSNAMES,
} from "../../constants";

const PRICE_SPREAD = 0.05;

function calcBuySell(market: number) {
  const half = PRICE_SPREAD / 2;
  return {
    buy: Math.max(1, +(market * (1 - half)).toFixed(2)),
    sell: Math.max(2, +(market * (1 + half)).toFixed(2)),
  };
}

export default function PriceManagement() {
  const rescrapePrices = useRescrapePrices();
  const updateManualPrice = useUpdateManualPrice();
  const createPrice = useCreatePrice();
  const queryClient = useQueryClient();

  const { data: items, isPending: isLoadingItems } = useAdminItemsQuery();

  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

  // Price form state
  const [marketPrice, setMarketPrice] = useState("");
  const [buyPrice, setBuyPrice] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [demand, setDemand] = useState("");

  const filteredItems = useMemo(() => {
    if (!items) return [];
    const q = search.toLowerCase().trim();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.displayName.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.rarity.toLowerCase().includes(q),
    );
  }, [items, search]);

  const handleSelectItem = (item: InventoryItem) => {
    setSelectedItem(item);
    // Pre-fill form with current prices
    const cp = item.currentPrices;
    if (cp) {
      setMarketPrice(String(cp.marketPrice ?? ""));
      const derived = calcBuySell(Number(cp.marketPrice ?? 0));
      setBuyPrice(String(cp.buyPrice ?? derived.buy));
      setSellPrice(String(cp.sellPrice ?? derived.sell));
      setDemand(String(cp.demand ?? ""));
    } else {
      setMarketPrice("");
      setBuyPrice("");
      setSellPrice("");
      setDemand("");
    }
  };

  const handleMarketPriceChange = (value: string) => {
    setMarketPrice(value);
    const num = parseFloat(value);
    if (!Number.isNaN(num) && num > 0) {
      const { buy, sell } = calcBuySell(num);
      setBuyPrice(String(buy));
      setSellPrice(String(sell));
    }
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
          setSelectedItem((prev) =>
            prev ? { ...prev, manualPrice: checked } : null,
          );
        },
      },
    );
  };

  const handleCreatePrice = () => {
    if (!selectedItem) return;
    const mp = parseFloat(marketPrice);
    const bp = parseFloat(buyPrice);
    const sp = parseFloat(sellPrice);
    const d = parseInt(demand, 10);
    if (
      Number.isNaN(mp) ||
      Number.isNaN(bp) ||
      Number.isNaN(sp) ||
      Number.isNaN(d)
    )
      return;
    if (mp < 1 || bp < 1 || sp < 2 || d < 1) return;

    createPrice.mutate(
      {
        itemDetailsId: selectedItem.id,
        marketPrice: mp,
        buyPrice: bp,
        sellPrice: sp,
        demand: d,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["adminItems"] });
        },
      },
    );
  };

  const isFormValid =
    selectedItem &&
    parseFloat(marketPrice) >= 1 &&
    parseFloat(buyPrice) >= 1 &&
    parseFloat(sellPrice) >= 2 &&
    parseInt(demand, 10) >= 1;

  const inputStyles = {
    ...ADMIN_INPUT_CLASSNAMES,
    inputWrapper: [...ADMIN_INPUT_CLASSNAMES.inputWrapper, "h-10"],
    input: [...ADMIN_INPUT_CLASSNAMES.input, "text-xs"],
  };

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      {/* Rescrape Card */}
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="bg-[#0A0A0B] p-6 border border-[#1A1A1D]/50 shadow-2xl shadow-black/30">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
                <SparkleIcon className="text-[#EA384D]" size={20} />
              </div>
              <div>
                <h3 className="text-white text-lg font-semibold">
                  Scrape Prices
                </h3>
                <p className="text-sm text-gray-400">
                  Trigger a fresh scrape of item values. Items with manual
                  pricing enabled will be skipped.
                </p>
              </div>
            </div>

            <Button
              className="bg-linear-to-r from-accent to-red-600 h-11 text-white font-medium border border-accent/30 shadow-lg hover:shadow-accent/30 transition-all"
              isLoading={rescrapePrices.isPending}
              radius="sm"
              startContent={
                !rescrapePrices.isPending && (
                  <ArrowCounterClockwiseIcon size={18} />
                )
              }
              onPress={() => rescrapePrices.mutate()}
            >
              {!rescrapePrices.isPending && "Rescrape Prices"}
            </Button>
          </div>
        </Card>
      </motion.div>

      {/* Item Price Management Card */}
      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="bg-[#0A0A0B] p-6 border border-[#1A1A1D]/50 shadow-2xl shadow-black/30">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
              <TagIcon className="text-[#EA384D]" size={20} />
            </div>
            <div>
              <h3 className="text-white text-lg font-semibold">
                Item Price Management
              </h3>
              <p className="text-sm text-gray-400">
                Override prices or toggle manual pricing per item
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Item Search & List */}
            <div className="space-y-4">
              <Input
                classNames={inputStyles}
                placeholder="Search items by name, type, or rarity…"
                startContent={
                  <MagnifyingGlassIcon className="text-gray-500" size={16} />
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <div className="bg-[#060607] border border-[#1A1A1D]/40 rounded-md max-h-[420px] overflow-y-auto scrollbar-thin scrollbar-thumb-[#1A1A1D] scrollbar-track-transparent">
                {isLoadingItems ? (
                  <div className="flex items-center justify-center py-12">
                    <Spinner color="current" size="sm" />
                    <span className="text-gray-400 text-sm ml-3">
                      Loading items…
                    </span>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="text-center py-12 text-gray-500 text-sm">
                    {search ? "No items match your search" : "No items found"}
                  </div>
                ) : (
                  filteredItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors border-b border-[#1A1A1D]/20 last:border-b-0 hover:bg-[#1A1A1D]/30 ${
                        selectedItem?.id === item.id
                          ? "bg-[#1A1A1D]/40 border-l-2 border-l-accent"
                          : ""
                      }`}
                      onClick={() => handleSelectItem(item)}
                    >
                      {item.image && (
                        <Image
                          alt={item.displayName}
                          className="rounded object-contain bg-[#0A0A0B]"
                          height={36}
                          src={item.image}
                          width={36}
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-white text-sm font-medium truncate">
                            {item.displayName}
                          </span>
                          {item.manualPrice && (
                            <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                              MANUAL
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] text-gray-500">
                            {item.rarity}
                          </span>
                          <span className="text-[11px] text-gray-600">·</span>
                          <span className="text-[11px] text-gray-500">
                            {item.type}
                          </span>
                          {item.currentPrices && (
                            <>
                              <span className="text-[11px] text-gray-600">
                                ·
                              </span>
                              <span className="text-[11px] text-emerald-400">
                                {Number(item.currentPrices.marketPrice)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Right: Selected Item Details & Actions */}
            <div className="space-y-5">
              {!selectedItem ? (
                <div className="flex flex-col items-center justify-center h-full py-16 text-gray-500">
                  <CurrencyCircleDollarIcon
                    className="mb-3 opacity-30"
                    size={48}
                  />
                  <p className="text-sm">Select an item to manage its price</p>
                </div>
              ) : (
                <>
                  {/* Item Header */}
                  <div className="bg-[#060607] border border-[#1A1A1D]/40 rounded-md p-4">
                    <div className="flex items-center gap-3">
                      {selectedItem.image && (
                        <Image
                          alt={selectedItem.displayName}
                          className="rounded object-contain bg-[#0A0A0B]"
                          height={48}
                          src={selectedItem.image}
                          width={48}
                        />
                      )}
                      <div>
                        <h4 className="text-white font-semibold">
                          {selectedItem.displayName}
                        </h4>
                        <p className="text-xs text-gray-400">
                          {selectedItem.rarity} · {selectedItem.type}
                          {selectedItem.chroma ? " · Chroma" : ""}
                        </p>
                      </div>
                    </div>

                    {selectedItem.currentPrices && (
                      <div className="grid grid-cols-3 gap-3 mt-4">
                        <div className="bg-[#0A0A0B] rounded p-2.5 text-center">
                          <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">
                            Market
                          </div>
                          <div className="text-sm text-white font-medium">
                            {Number(selectedItem.currentPrices.marketPrice)}
                          </div>
                        </div>
                        <div className="bg-[#0A0A0B] rounded p-2.5 text-center">
                          <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">
                            Buy
                          </div>
                          <div className="text-sm text-emerald-400 font-medium">
                            {Number(selectedItem.currentPrices.buyPrice)}
                          </div>
                        </div>
                        <div className="bg-[#0A0A0B] rounded p-2.5 text-center">
                          <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">
                            Sell
                          </div>
                          <div className="text-sm text-red-400 font-medium">
                            {Number(selectedItem.currentPrices.sellPrice)}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Manual Price Toggle */}
                  <div className="bg-[#060607] border border-[#1A1A1D]/40 rounded-md p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-white text-sm font-medium">
                          Manual Pricing
                        </h4>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {selectedItem.manualPrice
                            ? "Scraper will skip this item"
                            : "Price is updated automatically by scrapes"}
                        </p>
                      </div>
                      <Switch
                        aria-label="Toggle manual pricing"
                        classNames={{
                          wrapper: selectedItem.manualPrice
                            ? "bg-amber-500"
                            : "bg-[#1A1A1D]",
                        }}
                        isDisabled={updateManualPrice.isPending}
                        isSelected={selectedItem.manualPrice}
                        size="sm"
                        onValueChange={handleToggleManualPrice}
                      />
                    </div>
                  </div>

                  {/* Create Price Form */}
                  <div className="bg-[#060607] border border-[#1A1A1D]/40 rounded-md p-4 space-y-4">
                    <div>
                      <h4 className="text-white text-sm font-medium">
                        Set New Price
                      </h4>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Creates a new price record. Buy/sell auto-calculate from
                        market price but can be overridden.
                      </p>
                    </div>

                    <div className="space-y-3">
                      <Input
                        classNames={inputStyles}
                        label="Market Price"
                        min="1"
                        placeholder="0.00"
                        step="0.01"
                        type="number"
                        value={marketPrice}
                        onChange={(e) =>
                          handleMarketPriceChange(e.target.value)
                        }
                      />

                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          classNames={inputStyles}
                          description="Min: 1"
                          label="Buy Price"
                          min="1"
                          placeholder="0.00"
                          step="0.01"
                          type="number"
                          value={buyPrice}
                          onChange={(e) => handleBuyPriceChange(e.target.value)}
                        />
                        <Input
                          classNames={inputStyles}
                          description="Min: 2"
                          label="Sell Price"
                          min="2"
                          placeholder="0.00"
                          step="0.01"
                          type="number"
                          value={sellPrice}
                          onChange={(e) =>
                            handleSellPriceChange(e.target.value)
                          }
                        />
                      </div>

                      <Input
                        classNames={inputStyles}
                        description="1–10 scale"
                        label="Demand"
                        max="10"
                        min="1"
                        placeholder="1"
                        type="number"
                        value={demand}
                        onChange={(e) => setDemand(e.target.value)}
                      />
                    </div>

                    <Button
                      className="bg-linear-to-r from-accent to-red-600 w-full h-11 text-white font-medium border border-accent/30 shadow-lg hover:shadow-accent/30 transition-all"
                      isDisabled={!isFormValid}
                      isLoading={createPrice.isPending}
                      radius="sm"
                      startContent={
                        !createPrice.isPending && (
                          <CurrencyCircleDollarIcon size={18} />
                        )
                      }
                      onPress={handleCreatePrice}
                    >
                      {!createPrice.isPending && "Create Price"}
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
