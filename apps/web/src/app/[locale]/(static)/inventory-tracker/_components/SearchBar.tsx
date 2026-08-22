"use client";

import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import { Button, cn, Spinner } from "@heroui/react";
import { CaretRightIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import {
  CHROMA_COLOR,
  getRarityColor,
} from "@web/src/components/trade/cards/utils/color";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useRobloxUserSearch } from "@web/src/hooks/user/useRobloxUserSearch";
import { abbreviateCount, abbreviatePrice } from "@web/src/lib/utils";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "use-debounce";
import GlowPanel, { GLASS_FILL, GLASS_SURFACE } from "./GlowPanel";
import SegmentedControl from "./SegmentedControl";

export type SearchMode = "users" | "items";

// The dropdown is a shortlist, not the result set — the grids below are the browse surface
const MAX_SUGGESTIONS = 6;

// Long enough for a click on a suggestion to land before the list unmounts
const BLUR_DISMISS_MS = 150;

export default function SearchBar({
  items,
  mode,
  onModeChange,
  onSelectItem,
  onSelectUser,
}: {
  items: ValueSheetItemResponseDto[];
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  onSelectItem: (item: ValueSheetItemResponseDto) => void;
  onSelectUser: (user: AdminSearchResultRobloxUser) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.SEARCH");
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const blurTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(blurTimeout.current), []);
  const [debouncedQuery] = useDebounce(query, 300);

  const trimmed = debouncedQuery.trim();
  const { data: users, isFetching } = useRobloxUserSearch(
    mode === "users" ? trimmed : "",
  );

  const matchingItems = useMemo(() => {
    if (mode !== "items" || !trimmed) return [];
    const normalized = trimmed.toLowerCase();
    return items.filter((item) =>
      item.displayName.toLowerCase().includes(normalized),
    );
  }, [items, mode, trimmed]);

  const isOpen = isFocused && trimmed.length > 0;

  function submitTopResult() {
    if (mode === "items") {
      const first = matchingItems[0];
      if (first) selectItem(first);
      return;
    }
    const first = users?.[0];
    if (first) selectUser(first);
  }

  function selectItem(item: ValueSheetItemResponseDto) {
    setQuery("");
    setIsFocused(false);
    onSelectItem(item);
  }

  function selectUser(user: AdminSearchResultRobloxUser) {
    setQuery("");
    setIsFocused(false);
    onSelectUser(user);
  }

  return (
    <div className="relative">
      <div
        className={cn(
          GLASS_SURFACE,
          "flex flex-col gap-2 p-2 transition-colors sm:flex-row sm:items-center sm:gap-3",
          isOpen && "border-accent",
        )}
        style={{ backgroundImage: GLASS_FILL }}
      >
        <SegmentedControl
          ariaLabel={t("MODE_ARIA")}
          className="w-full sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none"
          options={[
            { id: "users", label: t("MODE_USERS") },
            { id: "items", label: t("MODE_ITEMS") },
          ]}
          value={mode}
          onChange={(next) => {
            setQuery("");
            onModeChange(next);
          }}
        />

        {/* sm:contents drops the wrapper so the row keeps its single-line desktop layout */}
        <div className="flex min-w-0 items-center gap-2 sm:contents">
          <input
            aria-label={t("ARIA")}
            className="min-w-0 flex-1 bg-transparent px-2 text-sm text-white outline-none placeholder:text-white/35"
            placeholder={
              mode === "users" ? t("PLACEHOLDER_USERS") : t("PLACEHOLDER_ITEMS")
            }
            type="search"
            value={query}
            onBlur={() => {
              clearTimeout(blurTimeout.current);
              blurTimeout.current = setTimeout(
                () => setIsFocused(false),
                BLUR_DISMISS_MS,
              );
            }}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => setIsFocused(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter") submitTopResult();
            }}
          />

          <Button
            className="h-10 shrink-0 gap-1.5 rounded-full bg-red-grad px-6 text-[13px] transition-opacity hover:opacity-90"
            size="sm"
            variant="primary"
            onPress={submitTopResult}
          >
            <MagnifyingGlassIcon size={14} weight="bold" />
            {t("SUBMIT")}
          </Button>
        </div>
      </div>

      {isOpen ? (
        <GlowPanel className="absolute inset-x-0 top-full z-30 mt-2">
          <div className="flex max-h-[min(60vh,30rem)] flex-col gap-2.5 overflow-y-auto overscroll-contain p-3.5">
            {mode === "items" ? (
              <ItemSuggestions
                items={matchingItems}
                onSelect={selectItem}
                totalCount={items.length}
              />
            ) : (
              <UserSuggestions
                isFetching={isFetching}
                onSelect={selectUser}
                users={users ?? []}
              />
            )}
          </div>
          <div className="h-px w-full bg-muted/12" />
        </GlowPanel>
      ) : null}
    </div>
  );
}

function SuggestionsHeader({ label, meta }: { label: string; meta?: string }) {
  return (
    <div className="flex shrink-0 items-center justify-between text-[11px] text-muted/45">
      <span className="font-semibold uppercase">{label}</span>
      {meta ? <span>{meta}</span> : null}
    </div>
  );
}

function ItemSuggestions({
  items,
  totalCount,
  onSelect,
}: {
  items: ValueSheetItemResponseDto[];
  totalCount: number;
  onSelect: (item: ValueSheetItemResponseDto) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.SEARCH");

  if (items.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted/45">{t("NO_ITEMS")}</p>
    );
  }

  return (
    <>
      <SuggestionsHeader
        label={t("MATCHING_ITEMS")}
        meta={t("RESULT_COUNT", {
          shown: String(Math.min(items.length, MAX_SUGGESTIONS)),
          total: totalCount.toLocaleString(),
        })}
      />
      {items.slice(0, MAX_SUGGESTIONS).map((item) => (
        <button
          key={item.id}
          className="flex w-full shrink-0 items-center gap-4 rounded-[15px] px-3 py-2.5 text-start transition-colors hover:bg-white/4"
          type="button"
          onClick={() => onSelect(item)}
        >
          <span className="relative h-11 w-11 shrink-0">
            <Image
              fill
              unoptimized
              alt={item.displayName}
              className="object-contain"
              src={item.image || fallbackImage}
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <span className="truncate text-sm font-medium text-white">
              {item.displayName}
            </span>
            <span
              className="truncate text-[10px] font-medium capitalize"
              style={{
                color: item.chroma ? CHROMA_COLOR : getRarityColor(item.rarity),
              }}
            >
              {item.rarity.toLowerCase()}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium tabular-nums text-white">
            <CoinIcon className="h-4 w-4" />
            {abbreviatePrice(
              item.currentPrices?.marketPrice?.toString() ?? "0",
            )}
          </span>
          <span className="hidden shrink-0 rounded-full bg-muted/6 px-2.5 py-[5px] text-[11px] font-medium tabular-nums text-muted/72 sm:block">
            {t("OWNERS", { count: abbreviateCount(item.holderCount) })}
          </span>
          <CaretRightIcon className="shrink-0 text-muted/45" size={12} />
        </button>
      ))}
    </>
  );
}

function UserSuggestions({
  users,
  isFetching,
  onSelect,
}: {
  users: AdminSearchResultRobloxUser[];
  isFetching: boolean;
  onSelect: (user: AdminSearchResultRobloxUser) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.SEARCH");

  if (isFetching) {
    return (
      <div className="flex items-center justify-center gap-3 py-8 text-sm text-muted/70">
        <Spinner color="current" size="sm" />
        {t("SEARCHING")}
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted/45">{t("NO_USERS")}</p>
    );
  }

  return (
    <>
      <SuggestionsHeader label={t("MATCHING_USERS")} />
      {users.slice(0, MAX_SUGGESTIONS).map((user) => (
        <button
          key={user.robloxUserId}
          className="flex w-full shrink-0 items-center gap-4 rounded-[15px] px-3 py-2.5 text-start transition-colors hover:bg-white/4"
          type="button"
          onClick={() => onSelect(user)}
        >
          <RobloxAvatar
            alt={user.username}
            className="h-11 w-11 shrink-0"
            src={user.avatarUrl}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <span className="truncate text-sm font-medium text-white">
              {user.displayName}
            </span>
            <span className="truncate text-[10px] font-medium text-muted/72">
              @{user.username}
            </span>
          </span>
          <CaretRightIcon className="shrink-0 text-muted/45" size={12} />
        </button>
      ))}
    </>
  );
}
