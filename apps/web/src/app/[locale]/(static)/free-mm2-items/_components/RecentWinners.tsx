"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { TrophyIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import { fetchRobloxAvatar } from "@web/src/utils/roblox";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { giveawayValue, isEnded, prizeName } from "./giveaway-utils";

type Winner = NonNullable<GiveawayResponseDto["winners"]>[number];

type RecentWinner = {
  winner: Winner;
  prize: string;
  value: string;
};

const MAX_RECENT_WINNERS = 8;

// Flatten winners from every ended giveaway into a single feed, newest first.
function buildRecentWinners(giveaways: GiveawayResponseDto[]): RecentWinner[] {
  return giveaways
    .filter((g) => isEnded(g) && g.winners?.length)
    .flatMap((g) =>
      (g.winners ?? []).map((winner) => ({
        winner,
        prize: prizeName(g),
        value: giveawayValue(g).toString(),
        wonAt: new Date(winner.createdAt).getTime(),
      })),
    )
    .sort((a, b) => b.wonAt - a.wonAt)
    .slice(0, MAX_RECENT_WINNERS)
    .map(({ winner, prize, value }) => ({ winner, prize, value }));
}

export function RecentWinners({
  giveaways,
}: {
  giveaways: GiveawayResponseDto[];
}) {
  const t = useTranslations("GIVEAWAY.RECENT_WINNERS");

  const recentWinners = buildRecentWinners(giveaways);
  if (recentWinners.length === 0) return null;

  return (
    <section className="mt-14">
      <div className="mb-5 flex items-center gap-2">
        <TrophyIcon className="size-6 text-warning" weight="fill" />
        <h2 className="text-xl font-black tracking-tight text-white">
          {t("TITLE")}
        </h2>
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {recentWinners.map(({ winner, prize, value }, index) => (
          <WinnerCard
            key={`${winner.user.robloxUserId}-${prize}`}
            winner={winner}
            prize={prize}
            value={value}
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
  index,
}: {
  winner: Winner;
  prize: string;
  value: string;
  index: number;
}) {
  const t = useTranslations("GIVEAWAY.RECENT_WINNERS");

  const { data: avatarUrl } = useQuery({
    queryKey: ["roblox-avatar", winner.user.robloxUserId],
    queryFn: () => fetchRobloxAvatar(winner.user.robloxUserId),
    enabled: !!winner.user.robloxUserId,
    staleTime: 3_600_000,
  });

  const initial = winner.user.robloxDisplayName.charAt(0).toUpperCase();

  return (
    <li
      className="flex animate-slide-fade-in items-center gap-3 rounded-xl border border-border bg-surface p-3"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-overlay text-base font-black text-muted">
        {avatarUrl ? (
          <Image
            alt={winner.user.robloxDisplayName}
            className="object-cover"
            fill
            sizes="44px"
            src={avatarUrl}
          />
        ) : (
          initial
        )}
      </span>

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
