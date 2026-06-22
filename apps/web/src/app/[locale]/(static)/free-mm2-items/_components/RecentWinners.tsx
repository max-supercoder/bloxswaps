"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useRecentWinners } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { useRobloxAvatar } from "@web/src/hooks/util/useRobloxAvatar";
import { abbreviatePrice } from "@web/src/lib/utils";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { giveawayValue, heroPrize, isEnded, prizeName } from "./giveaway-utils";

type Winner = NonNullable<GiveawayResponseDto["winners"]>[number];
type ItemDetails = GiveawayResponseDto["items"][number]["itemDetails"];

type RecentWinner = {
  winner: Winner;
  prize: string;
  value: string;
  image: NonNullable<ItemDetails>["image"] | undefined;
  rarity: NonNullable<ItemDetails>["rarity"] | undefined;
};

const MAX_RECENT_WINNERS = 12;

// Flatten winners from every ended giveaway into a single feed, newest first.
function buildRecentWinners(giveaways: GiveawayResponseDto[]): RecentWinner[] {
  return giveaways
    .filter((giveaway) => isEnded(giveaway) && giveaway.winners?.length)
    .flatMap((giveaway) => {
      const hero = heroPrize(giveaway);
      return (giveaway.winners ?? []).map((winner) => ({
        winner,
        prize: hero?.itemDetails?.displayName ?? prizeName(giveaway),
        value: giveawayValue(giveaway).toString(),
        image: hero?.itemDetails?.image,
        rarity: hero?.itemDetails?.rarity,
        wonAt: new Date(winner.createdAt).getTime(),
      }));
    })
    .sort((a, b) => b.wonAt - a.wonAt)
    .slice(0, MAX_RECENT_WINNERS)
    .map(({ winner, prize, value, image, rarity }) => ({
      winner,
      prize,
      value,
      image,
      rarity,
    }));
}

export function RecentWinners() {
  const t = useTranslations("GIVEAWAY.RECENT_WINNERS");
  const { data: giveaways = [], isLoading } = useRecentWinners();

  const recentWinners = buildRecentWinners(giveaways);

  if (isLoading || recentWinners.length === 0) return null;

  return (
    <section className="mt-14">
      <h2 className="mb-5 text-xl font-bold tracking-tight text-white">
        {t("TITLE")}
      </h2>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {recentWinners.map(({ winner, prize, value, image, rarity }, index) => (
          <WinnerCard
            key={`${winner.user.robloxUserId}-${prize}`}
            winner={winner}
            prize={prize}
            value={value}
            image={image}
            rarity={rarity}
            index={index}
          />
        ))}
      </ul>
    </section>
  );
}

function WinnerCard({
  winner,
  prize,
  value,
  image,
  rarity,
  index,
}: RecentWinner & { index: number }) {
  const t = useTranslations("GIVEAWAY.RECENT_WINNERS");
  const avatarUrl = useRobloxAvatar(
    winner.user.robloxUserId,
    winner.user.avatarUrl,
  );
  const initial = winner.user.robloxDisplayName.charAt(0).toUpperCase();
  const rarityColor = getRarityColor(rarity ?? "");

  return (
    <li
      className="flex w-[240px] shrink-0 animate-slide-fade-in snap-start items-center gap-3 rounded-2xl border border-border/60 bg-surface/40 p-3"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="relative size-12 shrink-0">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full opacity-30 blur-lg"
          style={{ backgroundColor: rarityColor }}
        />
        <Image
          alt={prize}
          className="relative object-contain"
          fill
          sizes="48px"
          src={image || fallbackImage}
        />
        <span className="absolute -end-1 -bottom-1 grid size-5 place-items-center overflow-hidden rounded-full bg-overlay text-[8px] font-black text-muted ring-2 ring-surface">
          {avatarUrl ? (
            <Image
              alt={winner.user.robloxDisplayName}
              className="object-cover"
              fill
              sizes="20px"
              src={avatarUrl}
            />
          ) : (
            initial
          )}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-white">
          {winner.user.robloxDisplayName}
        </p>
        <p className="truncate text-xs text-muted">{t("WON", { prize })}</p>
      </div>

      <span className="flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums text-white">
        <CoinIcon className="size-3.5" />
        {abbreviatePrice(value)}
      </span>
    </li>
  );
}
