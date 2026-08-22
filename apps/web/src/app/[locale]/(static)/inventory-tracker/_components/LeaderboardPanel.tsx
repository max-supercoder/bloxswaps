"use client";

import { Button, cn } from "@heroui/react";
import podiumImage from "@web/public/images/richest_seed.png";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useOwnProfileQuery } from "@web/src/hooks/inventory/useInventoryTrackerQueries";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  type LeaderboardEntry,
  MOCK_LEADERBOARD,
} from "../_data/leaderboardMock";
import { PREVIEW_LEADERBOARD, ROW_PAGE_SIZE, SITE_HOST } from "../constants";
import LoadMoreButton from "./LoadMoreButton";
import SegmentedControl from "./SegmentedControl";

// Second place renders left of the winner, third to the right
const PODIUM_ORDER = [2, 1, 3] as const;

type PodiumRank = (typeof PODIUM_ORDER)[number];

const RANGES = [
  { id: "weekly", labelKey: "RANGE_WEEKLY" },
  { id: "daily", labelKey: "RANGE_DAILY" },
  { id: "all", labelKey: "RANGE_ALL" },
] as const;

type Range = (typeof RANGES)[number]["id"];

// Nothing ranks by period yet, so only the default range is pickable
const UNRANKED_RANGES = ["daily", "all"] as const satisfies readonly Range[];

type Row = LeaderboardEntry & { isYou: boolean };

export default function LeaderboardPanel({
  onOpenProfile,
}: {
  onOpenProfile: (entry: LeaderboardEntry) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.LEADERBOARD");
  const [range, setRange] = useState<Range>("weekly");
  const [visibleCount, setVisibleCount] = useState(ROW_PAGE_SIZE);
  const { data: ownProfile } = useOwnProfileQuery();

  const rows: Row[] = PREVIEW_LEADERBOARD
    ? MOCK_LEADERBOARD.map((entry) => ({ ...entry, isYou: false }))
    : [];

  if (ownProfile) {
    rows.push({
      robloxUserId: ownProfile.robloxUserId,
      robloxUsername: ownProfile.robloxUsername,
      robloxDisplayName: ownProfile.robloxDisplayName,
      avatarUrl: ownProfile.avatarUrl,
      itemCount: ownProfile.inventory?.length ?? 0,
      totalInventoryValue: new Decimal(
        ownProfile.totalInventoryValue ?? 0,
      ).toNumber(),
      isYou: true,
    });
  }

  rows.sort((a, b) => b.totalInventoryValue - a.totalInventoryValue);

  const podium = rows.slice(0, 3);
  const visible = rows.slice(0, visibleCount);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-white sm:text-[32px] lg:text-[38px]">
            {t("TITLE")}
          </h1>
          <p className="mt-2 text-[13px] text-muted/60 sm:text-[14px]">
            {t("SUBTITLE")}
          </p>
        </div>
        <SegmentedControl<Range>
          ariaLabel={t("RANGE_ARIA")}
          disabledIds={UNRANKED_RANGES}
          options={RANGES.map((option) => ({
            id: option.id,
            label: t(option.labelKey),
          }))}
          value={range}
          onChange={setRange}
        />
      </div>

      <div className="relative mx-auto w-full max-w-[1150px] pt-20 sm:pt-14 lg:pt-4">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-[6%] bottom-[2%] top-[38%] bg-[radial-gradient(46%_58%_at_50%_78%,rgba(232,185,49,0.22),transparent_72%)]"
        />
        <div className="relative">
          <Image
            alt={t("PODIUM_ALT")}
            className="w-full select-none"
            sizes="(min-width: 960px) 920px, 100vw"
            src={podiumImage}
          />
          {PODIUM_ORDER.map((rank) => {
            const entry = podium[rank - 1];
            if (!entry) return null;
            return (
              <PodiumPlace
                key={entry.robloxUserId}
                entry={entry}
                rank={rank}
                onOpenProfile={() => onOpenProfile(entry)}
              />
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center gap-3 border-b border-border px-2 pb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted/45 sm:gap-4 sm:px-4 sm:text-[11px]">
          <span className="w-9 shrink-0 sm:w-14">{t("RANK_COLUMN")}</span>
          <span className="min-w-0 flex-1 sm:w-[34%] sm:flex-none">
            {t("PLAYER_COLUMN")}
          </span>
          <span className="hidden w-24 sm:block">{t("ITEMS_COLUMN")}</span>
          <span className="w-20 sm:w-auto sm:flex-1">{t("VALUE_COLUMN")}</span>
          <span className="w-24 shrink-0 sm:w-32" />
        </div>

        {visible.map((entry, index) => (
          <LeaderboardRow
            key={entry.robloxUserId}
            entry={entry}
            rank={index + 1}
            onOpenProfile={() => onOpenProfile(entry)}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-5">
        <p className="text-sm text-muted/72">
          {t("SHOWING_COUNT", {
            shown: visible.length.toLocaleString(),
            total: rows.length.toLocaleString(),
          })}
        </p>
        {visibleCount < rows.length ? (
          <LoadMoreButton
            label={t("LOAD_MORE")}
            onPress={() => setVisibleCount((count) => count + ROW_PAGE_SIZE)}
          />
        ) : null}
      </div>
    </div>
  );
}

// Each place is pinned over its own block in the 1257×661 podium render
const PODIUM_STYLES = {
  1: {
    place: "bottom-[60%] left-[49.5%] sm:bottom-[56%]",
    avatar:
      "h-14 w-14 rounded-full ring-2 ring-[#e8b931]/70 shadow-[0_0_32px_-4px_rgba(232,185,49,0.75)] sm:h-[84px] sm:w-[84px]",
    badge: "bg-linear-to-b from-[#f7d978] to-[#e8b931] text-[#2a2113]",
    value: "text-[#f2c94c]",
  },
  2: {
    place: "bottom-[50%] left-[20.6%] sm:bottom-[45%]",
    avatar:
      "h-12 w-12 rounded-full ring-2 ring-white/35 sm:h-[78px] sm:w-[78px]",
    badge: "bg-linear-to-b from-[#e6e9ef] to-[#b9bfcc] text-[#1c1f27]",
    value: "text-white",
  },
  3: {
    place: "bottom-[41%] left-[78.3%] sm:bottom-[36%]",
    avatar:
      "h-12 w-12 rounded-full ring-2 ring-[#cd7f32] shadow-[0_0_24px_-8px_rgba(205,127,50,0.6)] sm:h-[71px] sm:w-[71px]",
    badge: "bg-linear-to-b from-[#e0a267] to-[#cd7f32] text-[#241a10]",
    value: "text-[#e39b53]",
  },
} as const;

function PodiumPlace({
  entry,
  rank,
  onOpenProfile,
}: {
  entry: Row;
  rank: PodiumRank;
  onOpenProfile: () => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.LEADERBOARD");
  const style = PODIUM_STYLES[rank];
  const name = entry.robloxDisplayName || entry.robloxUsername;

  return (
    <div
      className={cn(
        "absolute flex w-[29%] -translate-x-1/2 flex-col items-center",
        style.place,
      )}
    >
      {/* Phones have no room for the button under each block, so the stack itself opens the profile */}
      <button
        className="flex w-full flex-col items-center"
        type="button"
        onClick={onOpenProfile}
      >
        <span className="relative">
          <RobloxAvatar
            alt={name}
            className={cn("shrink-0", style.avatar)}
            src={entry.avatarUrl}
          />
          <span
            className={cn(
              "absolute left-1/2 top-0 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[10px] font-bold leading-none shadow-[0_2px_8px_rgba(0,0,0,0.55)] sm:h-7 sm:w-7 sm:text-[11px]",
              style.badge,
            )}
          >
            #{rank}
          </span>
        </span>

        <span className="mt-2.5 max-w-full truncate text-[12px] font-bold text-white sm:text-[16px] lg:text-[18px]">
          {name}
        </span>
        <span
          className={cn(
            "mt-1 flex items-center gap-1.5 text-[13px] font-bold tabular-nums sm:text-[17px] lg:text-[19px]",
            style.value,
          )}
        >
          <CoinIcon className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 shrink-0" />
          {abbreviatePrice(String(entry.totalInventoryValue))}
        </span>
        <span className="mt-0.5 text-[10px] text-muted/55 sm:text-[12px]">
          {t("ITEM_COUNT", { count: entry.itemCount.toLocaleString() })}
        </span>
      </button>

      <Button
        className="mt-3.5 hidden h-9 rounded-lg px-5 text-[13px] sm:flex"
        size="sm"
        variant="secondary"
        onPress={onOpenProfile}
      >
        {t("VIEW_PROFILE")}
      </Button>
    </div>
  );
}

function LeaderboardRow({
  entry,
  rank,
  onOpenProfile,
}: {
  entry: Row;
  rank: number;
  onOpenProfile: () => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.LEADERBOARD");
  const name = entry.robloxDisplayName || entry.robloxUsername;

  return (
    <div
      className={cn(
        "flex items-center gap-3 border-b border-border px-2 py-3 transition-colors sm:gap-4 sm:px-4 sm:py-3.5",
        entry.isYou
          ? "bg-[radial-gradient(60%_130%_at_50%_135%,rgba(234,56,77,0.32),transparent_72%)]"
          : "hover:bg-white/[0.02]",
      )}
    >
      <span
        className={cn(
          "w-9 shrink-0 text-[13px] font-bold tabular-nums sm:w-14 sm:text-[15px]",
          entry.isYou ? "text-accent" : "text-muted/45",
        )}
      >
        #{rank}
      </span>

      <div className="flex min-w-0 flex-1 items-center gap-3 sm:w-[34%] sm:flex-none">
        <RobloxAvatar
          alt={name}
          className="h-8 w-8 shrink-0 rounded-full"
          src={entry.avatarUrl}
        />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-white sm:text-[14px]">
            {name}
          </p>
          {entry.isYou ? (
            <p className="mt-0.5 text-[11px] font-semibold text-accent sm:text-[12px]">
              {t("THATS_YOU")}
            </p>
          ) : (
            <p className="mt-0.5 hidden truncate text-[11px] text-muted/45 sm:block sm:text-[12px]">
              {SITE_HOST}/users/{entry.robloxUserId}
            </p>
          )}
        </div>
      </div>

      <span className="hidden w-24 text-[14px] tabular-nums text-muted/70 sm:block">
        {entry.itemCount.toLocaleString()}
      </span>

      <span className="flex w-20 items-center gap-1.5 text-[13px] font-bold tabular-nums text-white sm:w-auto sm:flex-1 sm:text-[15px]">
        <CoinIcon className="h-4 w-4 shrink-0" />
        {abbreviatePrice(String(entry.totalInventoryValue))}
      </span>

      <div className="w-24 shrink-0 text-end sm:w-32">
        <Button
          className="rounded-lg px-3 text-[11px] sm:text-[13px]"
          size="sm"
          variant={entry.isYou ? "primary" : "secondary"}
          onPress={onOpenProfile}
        >
          {entry.isYou ? t("MY_PROFILE") : t("VIEW_PROFILE")}
        </Button>
      </div>
    </div>
  );
}
