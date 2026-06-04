"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { ArrowLeftIcon, TrophyIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import { useAuthStore } from "@web/src/stores/auth";
import { fetchRobloxAvatar } from "@web/src/utils/roblox";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { GiveawayCountdown } from "./GiveawayCountdown";
import { GiveawayPrizeShowcase } from "./GiveawayPrizeShowcase";
import { GiveawayTaskItem } from "./GiveawayTaskItem";

type Winner = NonNullable<GiveawayResponseDto["winners"]>[number];

interface Props {
  giveaway: GiveawayResponseDto;
  onBack: () => void;
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="px-3 py-4 text-center">
      <p className="text-lg font-bold text-white">{value}</p>
      <p className="mt-1 text-xs text-white/40">{label}</p>
    </div>
  );
}

function WinnerRow({ winner }: { winner: Winner }) {
  const { data: avatarUrl } = useQuery({
    queryKey: ["roblox-avatar", winner.user.robloxUserId],
    queryFn: () => fetchRobloxAvatar(winner.user.robloxUserId),
    enabled: !!winner.user.robloxUserId,
    staleTime: 3_600_000,
  });

  return (
    <div className="flex items-center gap-3 rounded-md border border-white/10 bg-white/[0.02] p-2.5">
      <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md bg-white/5">
        {avatarUrl ? (
          <Image
            alt={winner.user.robloxDisplayName}
            className="object-cover"
            fill
            sizes="36px"
            src={avatarUrl}
          />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">
          {winner.user.robloxDisplayName}
        </p>
        <p className="truncate text-xs text-white/40">
          @{winner.user.robloxUsername}
        </p>
      </div>
      <TrophyIcon size={16} weight="fill" className="shrink-0 text-amber-400" />
    </div>
  );
}

export function GiveawayDetail({ giveaway, onBack }: Props) {
  const t = useTranslations("GIVEAWAY");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [ended, setEnded] = useState(false);

  const featured = giveaway.items[0];
  const featuredName =
    featured?.itemDetails?.displayName ?? featured?.itemDetailsId ?? "Prize";

  const earnedEntries = giveaway.tasks.reduce(
    (sum, task) => (task.completed ? sum + task.entries : sum),
    0,
  );

  const closed = ended || new Date(giveaway.endsAt).getTime() <= Date.now();
  const winners = giveaway.winners ?? [];
  const minsSinceEnd =
    (Date.now() - new Date(giveaway.endsAt).getTime()) / 60_000;

  return (
    <div className="mx-auto max-w-xl">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-white/60 transition-colors hover:text-white"
      >
        <ArrowLeftIcon size={16} weight="bold" />
        {t("DETAIL.BACK")}
      </button>

      <div className="overflow-hidden rounded-md border border-white/10 bg-overlay">
        <GiveawayPrizeShowcase
          itemDetails={featured?.itemDetails}
          name={featuredName}
          quantity={featured?.quantity ?? 1}
          variant="detail"
        />

        {giveaway.items.length > 1 ? (
          <div className="flex flex-wrap gap-2 px-4 py-3">
            {giveaway.items.map((item) => (
              <div
                key={item.itemDetailsId}
                className="relative h-12 w-12 shrink-0 rounded-md border border-white/8 bg-white/[0.03]"
                title={item.itemDetails?.displayName ?? item.itemDetailsId}
              >
                <Image
                  alt={item.itemDetails?.displayName ?? "Prize"}
                  className="object-contain p-1"
                  fill
                  sizes="48px"
                  src={item.itemDetails?.image || fallbackImage}
                />
                {item.quantity > 1 ? (
                  <span className="absolute -right-1 -top-1 rounded bg-black/70 px-1 text-[9px] font-bold text-white/90">
                    x{item.quantity}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        <div className="grid grid-cols-3 divide-x divide-white/10 border-y border-white/10">
          <Stat
            value={isAuthenticated ? String(earnedEntries) : "0"}
            label={t("DETAIL.YOUR_ENTRIES")}
          />
          <div className="flex flex-col items-center justify-center px-3 py-4 text-center">
            {closed ? (
              <span className="text-lg font-bold text-white/70">
                {t("DETAIL.ENDED")}
              </span>
            ) : (
              <GiveawayCountdown
                endsAt={giveaway.endsAt}
                variant="compact"
                onEnded={() => setEnded(true)}
              />
            )}
            <p className="mt-1 text-xs text-white/40">
              {t("DETAIL.TIME_LEFT")}
            </p>
          </div>
          <Stat
            value={String(giveaway.winnerCount)}
            label={t("DETAIL.WINNERS")}
          />
        </div>

        <div className="space-y-2 p-4">
          {closed ? (
            <>
              <p className="rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/50">
                {t("DETAIL.ENDED_NOTICE")}
              </p>
              <h3 className="flex items-center gap-2 pt-1 text-sm font-semibold text-white">
                <TrophyIcon
                  size={16}
                  weight="duotone"
                  className="text-amber-400"
                />
                {t("DETAIL.WINNERS_TITLE")}
              </h3>
              {winners.length === 0 ? (
                <p className="text-xs text-white/40">
                  {minsSinceEnd > 2
                    ? t("DETAIL.NO_WINNERS")
                    : t("DETAIL.WINNERS_PENDING")}
                </p>
              ) : (
                winners.map((winner) => (
                  <WinnerRow key={winner.user.robloxUserId} winner={winner} />
                ))
              )}
            </>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-white">
                {t("DETAIL.TASKS_TITLE")}
              </h3>
              {giveaway.tasks.map((task) => (
                <GiveawayTaskItem key={task.id} task={task} isActive />
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
