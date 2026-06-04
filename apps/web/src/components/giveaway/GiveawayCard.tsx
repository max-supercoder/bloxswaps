"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import { TrophyIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { GiveawayPrizeShowcase } from "./GiveawayPrizeShowcase";

interface Props {
  giveaway: GiveawayResponseDto;
  onSelect: () => void;
}

export function GiveawayCard({ giveaway, onSelect }: Props) {
  const t = useTranslations("GIVEAWAY");

  const featured = giveaway.items[0];
  const name =
    featured?.itemDetails?.displayName ?? featured?.itemDetailsId ?? "Prize";
  const extraCount = Math.max(0, giveaway.items.length - 1);
  const ended = new Date(giveaway.endsAt).getTime() <= Date.now();

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group block w-full overflow-hidden rounded-md border border-white/10 bg-overlay text-left transition-colors hover:border-white/20"
    >
      <GiveawayPrizeShowcase
        itemDetails={featured?.itemDetails}
        name={name}
        quantity={featured?.quantity ?? 1}
        extraCount={extraCount}
        variant="card"
        className={cn(ended && "opacity-60 grayscale")}
      />
      <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-sm text-white/70">
          <TrophyIcon
            size={16}
            weight="duotone"
            className={cn(ended ? "text-white/40" : "text-amber-400")}
          />
          {t("CARD.WINNERS", { count: giveaway.winnerCount })}
        </span>
        <span
          className={cn(
            "rounded px-4 py-1.5 text-sm font-medium transition-colors",
            ended
              ? "text-white/50"
              : "bg-white/5 text-white group-hover:bg-white/10",
          )}
        >
          {ended ? t("CARD.VIEW") : t("CARD.JOIN")}
        </span>
      </div>
    </button>
  );
}
