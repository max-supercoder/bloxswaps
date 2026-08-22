"use client";

import { MIN_MS } from "@bloxswaps/common";
import type {
  ItemHolderResponseDto,
  UserProfileResponseDto,
  ValueSheetItemResponseDto,
} from "@bloxswaps/dto";
import { cn, Spinner } from "@heroui/react";
import { ArrowLeftIcon, CaretDownIcon } from "@phosphor-icons/react";
import { useQueries } from "@tanstack/react-query";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import {
  CHROMA_COLOR,
  getRarityColor,
} from "@web/src/components/trade/cards/utils/color";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useItemHoldersQuery } from "@web/src/hooks/item/useItemHoldersQuery";
import { publicProfileKeys } from "@web/src/hooks/user/usePublicProfileQuery";
import { user as userApi } from "@web/src/lib/api/user";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { ROW_PAGE_SIZE, SITE_HOST } from "../constants";
import { SortSelect } from "./FilterControls";
import LoadMoreButton from "./LoadMoreButton";

const SORTS = [
  { id: "owned", labelKey: "SORT_OWNED" },
  { id: "value", labelKey: "SORT_VALUE" },
  { id: "name", labelKey: "SORT_NAME" },
] as const;

type Sort = (typeof SORTS)[number]["id"];

// Only the first few owners get a face in the header stack; the rest are just the count
const AVATAR_STACK_LIMIT = 5;

// Brand-red wash rising off the bottom edge of a hovered owner row
const ROW_HOVER_GLOW =
  "radial-gradient(50% 100% at 50% 100%, color-mix(in oklab, var(--accent) 24%, transparent) 15%, color-mix(in oklab, var(--accent) 12%, transparent) 58%, transparent 100%)";

// Column widths from the 1540px design canvas, scaled to the 1400px page container. Phones
// drop the header row and the value column, so the widths only apply from md up.
const OWNER_COLUMN = "min-w-0 flex-1 xl:w-[455px] xl:flex-none";
const OWNS_COLUMN = "shrink-0 md:w-[173px]";
const VALUE_COLUMN = "w-[228px] shrink-0";

export default function ItemOwnersPanel({
  item,
  onBack,
  onOpenProfile,
}: {
  item: ValueSheetItemResponseDto;
  onBack: () => void;
  onOpenProfile: (holder: ItemHolderResponseDto["user"]) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.ITEM_OWNERS");
  const tFilters = useTranslations("PAGES.INVENTORY_TRACKER.FILTERS");
  const format = useFormatter();
  const { data: holdersData, isLoading } = useItemHoldersQuery(item.id);
  const [sort, setSort] = useState<Sort>("owned");
  const [visibleCount, setVisibleCount] = useState(ROW_PAGE_SIZE);

  const holders = holdersData?.holders ?? [];

  // The holders payload carries no inventory value, so hydrate it per owner. Bounded by the
  // API's own top-holders cap, and every listed owner is public by definition.
  const profiles = useQueries({
    queries: holders.map((holder) => ({
      queryKey: publicProfileKeys.detail(holder.user.robloxUserId),
      queryFn: () => userApi.getPublicProfile(holder.user.robloxUserId),
      staleTime: 5 * MIN_MS,
      retry: false,
    })),
  });

  const rows = holders
    .map((holder, index) => ({
      holder,
      inventoryValue: profiles[index]?.data?.totalInventoryValue ?? null,
    }))
    .sort((a, b) => {
      if (sort === "name") {
        return a.holder.user.robloxUsername.localeCompare(
          b.holder.user.robloxUsername,
        );
      }
      if (sort === "value") {
        return new Decimal(b.inventoryValue ?? 0).comparedTo(
          new Decimal(a.inventoryValue ?? 0),
        );
      }
      return b.holder.quantity - a.holder.quantity;
    });

  const visible = rows.slice(0, visibleCount);
  const rarityColor = item.chroma ? CHROMA_COLOR : getRarityColor(item.rarity);
  const rarityLabel = item.chroma
    ? tFilters("RARITIES.CHROMA")
    : tFilters(`RARITIES.${item.rarity}`);
  const displayName = item.chroma
    ? `Chroma ${item.displayName}`
    : item.displayName;

  return (
    <div className="flex flex-col gap-6 sm:gap-10">
      <div>
        <button
          className="mb-4 flex w-fit items-center gap-2 text-xs text-muted/72 transition-colors hover:text-white"
          type="button"
          onClick={onBack}
        >
          <ArrowLeftIcon size={14} />
          {t("BACK")}
        </button>

        <div
          className="flex flex-col gap-4 overflow-hidden rounded-[20px] border px-4 py-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-8 sm:px-10 sm:py-9"
          // Rarity tints the edge and washes down from the top, a little left of centre
          style={{
            borderColor: `${rarityColor}4d`,
            backgroundImage: `radial-gradient(34% 100% at 37% 0%, ${rarityColor}33 0%, transparent 100%)`,
          }}
        >
          <div className="flex min-w-0 items-center gap-4 sm:gap-[30px]">
            <div className="relative size-[68px] shrink-0 sm:size-[110px] lg:size-[150px]">
              <Image
                fill
                unoptimized
                alt={displayName}
                className="object-contain"
                sizes="150px"
                src={item.image || fallbackImage}
              />
            </div>

            <div className="flex min-w-0 flex-col gap-1.5 sm:gap-3">
              <p
                className="text-[10px] font-medium capitalize sm:text-xs"
                style={{ color: rarityColor }}
              >
                {rarityLabel}
              </p>
              <h2 className="truncate text-[22px] font-extrabold leading-none text-white sm:text-[32px] lg:text-[44px]">
                {displayName}
              </h2>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="flex items-center gap-1.5">
                  <CoinIcon className="h-4 w-4 shrink-0 sm:h-[22px] sm:w-[22px]" />
                  <span className="text-[17px] font-bold leading-none tabular-nums text-white sm:text-[25px]">
                    {abbreviatePrice(
                      item.currentPrices?.marketPrice?.toString() ?? "0",
                    )}
                  </span>
                </span>
                <PriceChangeChip
                  change={item.priceChange24h}
                  marketPrice={item.currentPrices?.marketPrice}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-muted/12 pt-4 sm:flex-col sm:items-end sm:gap-3.5 sm:border-t-0 sm:pt-0">
            <div className="flex min-w-0 items-center gap-2.5 sm:flex-col sm:items-end sm:gap-3.5">
              <p className="text-[28px] font-semibold leading-none tabular-nums text-white sm:text-[32px] lg:text-[44px]">
                {holdersData ? format.number(holdersData.holderCount) : "—"}
              </p>
              <p className="text-[11px] leading-tight text-muted/72 sm:text-sm">
                {t("OWNERS_ON_SITE")}
              </p>
            </div>
            {holders.length > 0 ? (
              <div className="flex shrink-0 -space-x-2.5 rtl:space-x-reverse">
                {holders.slice(0, AVATAR_STACK_LIMIT).map((holder) => (
                  <RobloxAvatar
                    key={holder.user.robloxUserId}
                    alt={holder.user.robloxUsername}
                    className="h-[26px] w-[26px] ring-2 ring-background sm:h-[30px] sm:w-[30px]"
                    src={holder.user.avatarUrl}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <section className="flex flex-col gap-4 sm:gap-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[13px] font-semibold uppercase text-white sm:text-[17px]">
            {t("TITLE")}
          </h3>
          <SortSelect<Sort>
            label={t("SORT")}
            options={SORTS.map((option) => ({
              id: option.id,
              label: t(option.labelKey),
            }))}
            value={sort}
            onChange={setSort}
          />
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner color="danger" size="lg" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted/45">
            {t("NO_OWNERS")}
          </p>
        ) : (
          <>
            <div className="flex flex-col">
              <div className="hidden h-7 items-start border-b border-muted/12 md:flex">
                <span
                  className={cn(
                    "text-xs font-medium uppercase text-muted/72",
                    OWNER_COLUMN,
                  )}
                >
                  {t("OWNER_COLUMN")}
                </span>
                <ColumnSortButton
                  className={OWNS_COLUMN}
                  isActive={sort === "owned"}
                  label={t("OWNS_COLUMN")}
                  onSort={() => setSort("owned")}
                />
                <ColumnSortButton
                  className={VALUE_COLUMN}
                  isActive={sort === "value"}
                  label={t("VALUE_COLUMN")}
                  onSort={() => setSort("value")}
                />
                <span className="hidden flex-1 xl:block" />
              </div>

              {visible.map(({ holder, inventoryValue }) => (
                <OwnerRow
                  key={holder.user.robloxUserId}
                  holder={holder}
                  inventoryValue={inventoryValue}
                  itemImage={item.image}
                  itemName={displayName}
                  onOpenProfile={() => onOpenProfile(holder.user)}
                />
              ))}
            </div>

            <div className="flex flex-col items-center gap-3 pt-1.5 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-5">
              <p className="text-center text-xs text-muted/72 sm:text-sm">
                {t("SHOWING", {
                  shown: visible.length,
                  total: holdersData?.holderCount ?? 0,
                })}
              </p>
              {visibleCount < rows.length ? (
                <LoadMoreButton
                  className="w-full sm:w-auto"
                  label={t("LOAD_MORE")}
                  onPress={() =>
                    setVisibleCount((count) => count + ROW_PAGE_SIZE)
                  }
                />
              ) : null}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function PriceChangeChip({
  change,
  marketPrice,
}: {
  change: ValueSheetItemResponseDto["priceChange24h"];
  marketPrice:
    | ValueSheetItemResponseDto["currentPrices"]["marketPrice"]
    | undefined;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.ITEM_OWNERS");
  if (change === null) return null;

  // priceChange24h is an absolute delta, so yesterday's price has to come back out of it
  const delta = new Decimal(change);
  const previous = new Decimal(marketPrice ?? 0).minus(delta);
  if (delta.isZero() || previous.lte(0)) return null;

  const percent = delta.div(previous).times(100).toDP(1);
  const isUp = percent.isPositive();

  return (
    <span
      className={cn(
        "rounded-full px-2 py-1 text-[10px] font-medium tabular-nums sm:px-3 sm:py-1.5 sm:text-xs",
        isUp ? "bg-success/10 text-success" : "bg-danger/10 text-danger",
      )}
    >
      {t("CHANGE_24H", {
        change: `${isUp ? "+" : ""}${percent.toString()}`,
      })}
    </span>
  );
}

function ColumnSortButton({
  className,
  isActive,
  label,
  onSort,
}: {
  className?: string;
  isActive: boolean;
  label: string;
  onSort: () => void;
}) {
  return (
    <button
      className={cn(
        "flex items-center gap-1.5 text-xs font-medium uppercase transition-colors",
        isActive ? "text-accent" : "text-muted/72 hover:text-white",
        className,
      )}
      type="button"
      onClick={onSort}
    >
      {label}
      <CaretDownIcon size={10} weight="bold" />
    </button>
  );
}

/** Coin + amount, sized by the caller — under the name on phones, its own column from md up. */
function InventoryValue({
  className,
  value,
}: {
  className?: string;
  value: Decimal | null;
}) {
  if (value === null) {
    return <span className={cn("text-muted/45", className)}>—</span>;
  }

  return (
    <span
      className={cn(
        "flex items-center gap-1 tabular-nums text-white",
        className,
      )}
    >
      <CoinIcon className="h-[1.25em] w-[1.25em] shrink-0" />
      {abbreviatePrice(value.toString())}
    </span>
  );
}

function OwnerRow({
  holder,
  inventoryValue,
  itemImage,
  itemName,
  onOpenProfile,
}: {
  holder: ItemHolderResponseDto;
  inventoryValue: UserProfileResponseDto["totalInventoryValue"] | null;
  itemImage: ValueSheetItemResponseDto["image"];
  itemName: ValueSheetItemResponseDto["displayName"];
  onOpenProfile: () => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.ITEM_OWNERS");
  const name = holder.user.robloxDisplayName || holder.user.robloxUsername;

  return (
    <div className="group relative flex items-center gap-3 border-b border-muted/12 py-3.5 last:border-b-0 md:gap-0 md:py-4">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100"
        style={{ backgroundImage: ROW_HOVER_GLOW }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-linear-to-r from-accent/0 via-accent to-accent/0 opacity-0 transition-opacity group-hover:opacity-100"
      />

      {/* Phones drop the button, so the row itself opens the profile */}
      <button
        aria-label={t("VIEW_PROFILE")}
        className="absolute inset-0 z-10 cursor-pointer md:hidden"
        type="button"
        onClick={onOpenProfile}
      />

      <div
        className={cn(
          "relative flex items-center gap-3 sm:gap-3.5",
          OWNER_COLUMN,
        )}
      >
        <RobloxAvatar
          alt={name}
          className="h-9 w-9 shrink-0 sm:h-10 sm:w-10"
          src={holder.user.avatarUrl}
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate text-sm font-semibold text-white sm:text-base">
            {name}
          </p>
          <InventoryValue
            className="text-xs font-semibold md:hidden"
            value={inventoryValue}
          />
          <p className="hidden truncate text-xs font-medium text-muted/72 md:block">
            {SITE_HOST}/users/{holder.user.robloxUserId}
          </p>
        </div>
      </div>

      <div className={cn("relative", OWNS_COLUMN)}>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-grad-1 px-2 py-1 sm:gap-2 sm:px-2.5 sm:py-1.5">
          <span className="relative h-[18px] w-[18px] shrink-0 sm:h-5 sm:w-5">
            <Image
              fill
              unoptimized
              alt={itemName}
              className="object-contain"
              sizes="20px"
              src={itemImage || fallbackImage}
            />
          </span>
          <span className="text-xs font-bold tabular-nums text-white sm:text-sm">
            x{holder.quantity}
          </span>
        </span>
      </div>

      <InventoryValue
        className={cn(
          "relative hidden text-sm font-medium md:flex",
          VALUE_COLUMN,
        )}
        value={inventoryValue}
      />

      <span className="hidden flex-1 xl:block" />

      <button
        className="relative hidden shrink-0 rounded-[15px] bg-grad-1 px-5 py-2.5 text-sm font-medium text-muted/72 transition-colors group-hover:bg-red-grad group-hover:text-accent-foreground md:block"
        type="button"
        onClick={onOpenProfile}
      >
        {t("VIEW_PROFILE")}
      </button>
    </div>
  );
}
