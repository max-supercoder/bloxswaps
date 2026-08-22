"use client";

import { Button, cn } from "@heroui/react";
import coinImage from "@web/public/images/coin.png";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useOwnProfileQuery } from "@web/src/hooks/inventory/useInventoryTrackerQueries";
import { abbreviatePrice, formatPrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { type CSSProperties, useState } from "react";
import {
  type LeaderboardEntry,
  MOCK_LEADERBOARD,
} from "../_data/leaderboardMock";
import {
  LEADERBOARD_TOP_COUNT,
  PREVIEW_LEADERBOARD,
  ROW_PAGE_SIZE,
  SITE_HOST,
} from "../constants";
import { GLASS_FILL, GLASS_SURFACE } from "./GlowPanel";
import LoadMoreButton from "./LoadMoreButton";
import {
  BEAM_GLOW_INSET,
  BEAM_RECT,
  CARD,
  CARD_RIM,
  CARD_RIM_MASK,
  COIN_VIGNETTE,
  COLUMN,
  COLUMN_GAP,
  column,
  FLOATING_ART,
  FLOATING_COINS,
  FRAME_WIDTH,
  floatingStyle,
  PILLAR_BLUR,
  PILLAR_FILL,
  PILLAR_RADIUS,
  PILLAR_RECT,
  PODIUM,
  PODIUM_ORDER,
  PODIUM_PLACES,
  type PodiumRank,
  RANK_LABEL,
  RUNNER_UP_DROP,
  ratio,
  YOU_ROW_GLOW,
} from "./leaderboard.constants";
import SegmentedControl from "./SegmentedControl";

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
  rows.length = Math.min(rows.length, LEADERBOARD_TOP_COUNT);

  const podium = rows.slice(0, PODIUM_ORDER.length);
  const visible = rows.slice(0, visibleCount);

  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-white sm:text-[36px] lg:text-[44px] lg:leading-[52px]">
            {t("TITLE")}
          </h1>
          <p className="mt-2.5 text-[15px] text-muted/72 sm:text-[16px] lg:text-[18px]">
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

      {/* The band is the Figma frame, and that frame is the whole page — so it breaks out to full
          width, which html/body already clip. */}
      <section
        aria-label={t("PODIUM_ALT")}
        className="relative left-1/2 -translate-x-1/2"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 hidden lg:block"
        >
          {FLOATING_ART.map(({ alt, src, ...art }) => (
            <Image
              key={src.src}
              alt={t(alt)}
              className="absolute h-auto"
              sizes="280px"
              src={src}
              style={floatingStyle(art)}
            />
          ))}
          {FLOATING_COINS.map((coin) => (
            <span
              key={coin.box.x}
              className="absolute aspect-square"
              style={floatingStyle(coin)}
            >
              <Image
                alt={t("COIN_ALT")}
                className="h-full w-full object-contain"
                sizes="280px"
                src={coinImage}
              />
              <span
                className="absolute inset-0 opacity-20"
                style={{ backgroundImage: COIN_VIGNETTE }}
              />
            </span>
          ))}
        </div>

        <div
          className="relative mx-auto grid w-full grid-cols-3 items-start gap-x-1 px-4 sm:gap-x-3 sm:px-6 lg:w-(--podium-width) lg:gap-x-(--column-gap) lg:px-0"
          style={
            {
              "--column-gap": ratio(COLUMN_GAP, PODIUM.width),
              "--podium-width": ratio(PODIUM.width, FRAME_WIDTH),
            } as CSSProperties
          }
        >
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
      </section>

      <div>
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3 sm:hidden">
          <h2 className="text-[13px] font-bold uppercase tracking-wide text-white">
            {t("ALL_PLAYERS")}
          </h2>
          <span className="text-[12px] text-muted/72">
            {t("TOP_COUNT", { count: LEADERBOARD_TOP_COUNT.toLocaleString() })}
          </span>
        </div>

        <div className="hidden items-center gap-4 border-b border-border px-4 pb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted/45 sm:flex">
          <span className="w-14 shrink-0">{t("RANK_COLUMN")}</span>
          <span className="w-[34%]">{t("PLAYER_COLUMN")}</span>
          <span className="w-24">{t("ITEMS_COLUMN")}</span>
          <span className="flex-1">{t("VALUE_COLUMN")}</span>
          <span className="w-32 shrink-0" />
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
  const place = PODIUM_PLACES[rank];
  const name = entry.robloxDisplayName || entry.robloxUsername;

  return (
    // A container, so everything inside is sized in column units and holds its proportions
    <div
      className={cn(
        "@container relative mt-(--place-drop) w-full",
        place.order,
      )}
      style={
        {
          "--place-accent": place.accent,
          "--place-rim": place.rim,
          "--place-drop":
            rank === 1 ? "0px" : ratio(RUNNER_UP_DROP, COLUMN.width),
        } as CSSProperties
      }
    >
      <div
        className="relative w-full"
        style={{ aspectRatio: `${COLUMN.width} / ${COLUMN.height}` }}
      >
        {place.pillar ? <PodiumPillar /> : null}
        <BeamArt src={place.beam.src} />

        <Image
          aria-hidden
          alt=""
          className="pointer-events-none absolute object-contain"
          sizes="(min-width: 1024px) 640px, 200px"
          src={place.character}
          style={{
            height: ratio(place.characterRect.height, COLUMN.height),
            left: ratio(place.characterRect.x, COLUMN.width),
            top: ratio(place.characterRect.y, COLUMN.height),
            width: ratio(place.characterRect.width, COLUMN.width),
          }}
        />

        <span
          className="absolute top-0 font-bold text-(--place-accent)"
          style={{
            fontSize: column(RANK_LABEL.size),
            left: ratio(RANK_LABEL.x, COLUMN.width),
            lineHeight: RANK_LABEL.trimmedHeight / RANK_LABEL.size.px,
          }}
        >
          #{rank}
        </span>
      </div>

      {/* Floored text overflows a phone-wide column, so below lg the card stays in flow, lifted
          onto the design's mark instead of spilling past the podium's floor. */}
      <div
        className={cn(
          "relative mt-(--card-lift) flex w-full flex-col lg:absolute lg:left-1/2 lg:top-(--card-top) lg:mt-0 lg:w-(--card-width) lg:-translate-x-1/2",
          GLASS_SURFACE,
          // the design draws this card’s edge as the gradient rim below, not a flat border
          "border-0",
        )}
        style={
          {
            "--card-lift": `-${ratio(COLUMN.height - CARD.y, COLUMN.width)}`,
            "--card-top": ratio(CARD.y, COLUMN.height),
            "--card-width": ratio(CARD.width, COLUMN.width),
            backgroundImage: `${place.wash}, ${GLASS_FILL}`,
            gap: column(CARD.gap),
            padding: column(CARD.padding),
          } as CSSProperties
        }
      >
        <CardRim />

        <div
          className="flex flex-col items-center lg:flex-row"
          style={{ gap: column(CARD.gap) }}
        >
          <span
            className="block shrink-0"
            style={{ height: column(CARD.avatar), width: column(CARD.avatar) }}
          >
            <RobloxAvatar
              alt={name}
              className="h-full w-full rounded-full ring-[1.7px] ring-(--place-accent)"
              src={entry.avatarUrl}
            />
          </span>
          <div
            className="flex w-full min-w-0 flex-col items-center text-center lg:w-auto lg:flex-1 lg:items-start lg:text-start"
            style={{ gap: column(CARD.rowGap) }}
          >
            <p
              className="max-w-full truncate font-bold text-white"
              style={{ fontSize: column(CARD.nameText) }}
            >
              {name}
            </p>
            <span
              className="flex items-center font-bold tabular-nums text-(--place-accent)"
              style={{
                fontSize: column(CARD.valueText),
                gap: column(CARD.valueGap),
              }}
            >
              <span
                className="block shrink-0"
                style={{ height: column(CARD.coin), width: column(CARD.coin) }}
              >
                <CoinIcon className="h-full w-full" />
              </span>
              {formatPrice(entry.totalInventoryValue)}
            </span>
            <p
              className="font-medium text-muted/72"
              style={{ fontSize: column(CARD.itemsText) }}
            >
              {t("ITEM_COUNT", { count: entry.itemCount.toLocaleString() })}
            </p>
          </div>
        </div>

        <Button
          className="w-full rounded-[15px] bg-white/5 font-medium text-white"
          style={{
            fontSize: column(CARD.buttonText),
            height: column(CARD.buttonHeight),
          }}
          variant="secondary"
          onPress={onOpenProfile}
        >
          {t("VIEW_PROFILE")}
        </Button>
      </div>
    </div>
  );
}

function CardRim() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-[inherit] p-px"
      style={{
        backgroundImage: CARD_RIM,
        mask: CARD_RIM_MASK,
        maskComposite: "exclude",
        WebkitMask: CARD_RIM_MASK,
        WebkitMaskComposite: "xor",
      }}
    />
  );
}

function PodiumPillar() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-1/2 -translate-x-1/2"
      style={{
        backgroundImage: PILLAR_FILL,
        borderRadius: `${column(PILLAR_RADIUS)} ${column(PILLAR_RADIUS)} 0 0`,
        filter: `blur(${column(PILLAR_BLUR)})`,
        height: ratio(PILLAR_RECT.height, COLUMN.height),
        top: ratio(PILLAR_RECT.y, COLUMN.height),
        width: ratio(PILLAR_RECT.width, COLUMN.width),
      }}
    />
  );
}

/** Inset so the glow baked into the canvas spills outside the shape's box; Figma mirrors it. */
function BeamArt({ src }: { src: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-1/2 -translate-x-1/2"
      style={{
        height: ratio(BEAM_RECT.height, COLUMN.height),
        top: ratio(BEAM_RECT.y, COLUMN.height),
        width: ratio(BEAM_RECT.width, COLUMN.width),
      }}
    >
      <span
        className="absolute -scale-x-100 bg-[length:100%_100%] bg-no-repeat"
        style={{ ...BEAM_GLOW_INSET, backgroundImage: `url(${src})` }}
      />
    </span>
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
        "relative flex items-center gap-3 border-b border-border py-3.5 transition-colors sm:gap-4 sm:px-4",
        !entry.isYou && "hover:bg-white/[0.02]",
      )}
      style={entry.isYou ? { backgroundImage: YOU_ROW_GLOW } : undefined}
    >
      {/* Phones drop the button, so the row itself opens the profile */}
      <button
        aria-label={entry.isYou ? t("MY_PROFILE") : t("VIEW_PROFILE")}
        className="absolute inset-0 z-10 cursor-pointer sm:hidden"
        type="button"
        onClick={onOpenProfile}
      />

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
          className="size-10 shrink-0 rounded-full sm:size-8"
          src={entry.avatarUrl}
        />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold text-white sm:text-[14px] sm:font-semibold">
            {name}
          </p>
          {entry.isYou ? (
            <p className="mt-0.5 text-[12px] font-semibold text-accent">
              {t("THATS_YOU")}
            </p>
          ) : (
            <>
              <span className="mt-0.5 flex items-center gap-1.5 text-[13px] font-semibold tabular-nums text-muted/72 sm:hidden">
                <CoinIcon className="size-3.5 shrink-0" />
                {formatPrice(entry.totalInventoryValue)}
              </span>
              <p className="mt-0.5 hidden truncate text-[12px] text-muted/45 sm:block">
                {SITE_HOST}/users/{entry.robloxUserId}
              </p>
            </>
          )}
        </div>
      </div>

      <span className="shrink-0 text-[12px] tabular-nums text-muted/45 sm:hidden">
        {t("ITEM_COUNT", { count: entry.itemCount.toLocaleString() })}
      </span>

      <span className="hidden w-24 text-[14px] tabular-nums text-muted/70 sm:block">
        {entry.itemCount.toLocaleString()}
      </span>

      <span className="hidden flex-1 items-center gap-1.5 text-[15px] font-bold tabular-nums text-white sm:flex">
        <CoinIcon className="h-4 w-4 shrink-0" />
        {abbreviatePrice(String(entry.totalInventoryValue))}
      </span>

      <div className="hidden w-32 shrink-0 text-end sm:block">
        <Button
          className="rounded-lg px-3 text-[13px]"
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
