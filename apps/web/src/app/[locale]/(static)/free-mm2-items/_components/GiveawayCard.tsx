"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import { TrophyIcon } from "@phosphor-icons/react";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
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

  const quantity = featured?.quantity ?? 1;
  const rarityColor = getRarityColor(featured?.itemDetails?.rarity ?? "");

  return (
    <button
      type="button"
      onClick={onSelect}
      style={
        ended ? undefined : ({ "--gw-ring": rarityColor } as CSSProperties)
      }
      className={cn(
        "group relative block w-full overflow-hidden rounded-md border border-border bg-surface text-left transition-[background-color,border-color,transform] duration-200 hover:bg-surface-secondary motion-safe:hover:-translate-y-0.75",
        !ended && "giveaway-spotlight",
      )}
    >
      <GiveawayPrizeShowcase
        itemDetails={featured?.itemDetails}
        name={name}
        quantity={quantity}
        variant="card"
        className={cn(ended && "opacity-60 grayscale")}
      />
      <div className="flex items-center gap-2 px-4 pt-3">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
          {name}
          {quantity > 1 ? (
            <span className="font-medium text-muted"> ×{quantity}</span>
          ) : null}
        </p>
        {extraCount > 0 ? (
          <span className="shrink-0 rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-muted">
            +{extraCount} {extraCount === 1 ? "prize" : "prizes"}
          </span>
        ) : null}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 border-t border-border px-4 py-2.5">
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
            "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
            ended
              ? "text-muted"
              : "bg-default text-default-foreground group-hover:bg-accent group-hover:text-accent-foreground",
          )}
        >
          {ended ? t("CARD.VIEW") : t("CARD.JOIN")}
        </span>
      </div>
    </button>
  );
}
