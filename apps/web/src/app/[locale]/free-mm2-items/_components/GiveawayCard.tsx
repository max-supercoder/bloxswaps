"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { Button } from "@heroui/react";
import { TimerIcon, TrophyIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useGiveawayTaskCompletions } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { abbreviatePrice } from "@web/src/lib/utils";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { GiveawayCountdown } from "./GiveawayCountdown";
import {
  giveawayValue,
  hasStarted,
  heroPrize,
  isEnded,
  prizeNames,
} from "./giveaway-utils";

export function GiveawayCard({
  giveaway,
  onSelect,
}: {
  giveaway: GiveawayResponseDto;
  onSelect: (id: GiveawayResponseDto["id"]) => void;
}) {
  const t = useTranslations("GIVEAWAY");
  const prize = heroPrize(giveaway);
  const color = getRarityColor(prize?.itemDetails?.rarity ?? "");
  const { data: completedTaskIds } = useGiveawayTaskCompletions(giveaway.id);
  const ended = isEnded(giveaway);
  const started = hasStarted(giveaway);
  const entered =
    giveaway.tasks.length > 0 &&
    giveaway.tasks.every(({ id }) => completedTaskIds?.has(id));
  const value = giveawayValue(giveaway).toString();
  const title = prizeNames(giveaway);

  const actionLabel = (() => {
    if (!started) return t("CARD.STARTS_SOON");
    if (ended) return t("DETAIL.ENDED");
    if (entered) return t("CARD.JOINED");
    return t("CARD.JOIN");
  })();

  return (
    <div className="group flex w-[280px] shrink-0 snap-start flex-col rounded-2xl border border-border/60 bg-surface/40 p-5 transition-colors hover:border-border">
      <div className="relative mb-4 flex h-44 items-center justify-center">
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 aspect-square w-3/4 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 blur-2xl"
          style={{ backgroundColor: color }}
        />
        <div className="relative h-full w-full max-w-[190px] transition-transform duration-300 ease-out group-hover:scale-105">
          <Image
            alt={prize?.itemDetails?.displayName ?? "Prize"}
            src={prize?.itemDetails?.image || fallbackImage}
            fill
            sizes="190px"
            className="object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)]"
          />
        </div>
      </div>

      <h3 className="truncate text-lg font-bold text-white">
        {title.hasMore ? t("PRIZES_MORE", { names: title.text }) : title.text}
      </h3>
      <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-muted">
        {t("FEATURED.WORTH")}
        <CoinIcon className="size-4" />
        <span className="font-bold tabular-nums text-foreground">
          {abbreviatePrice(value)}
        </span>
      </p>

      <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5">
          <TimerIcon className="size-4 shrink-0" weight="fill" />
          {ended ? (
            <span className="font-semibold">{t("DETAIL.ENDED")}</span>
          ) : (
            <GiveawayCountdown
              endsAt={started ? giveaway.endsAt : giveaway.startsAt}
              variant="compact"
              className="font-sans text-sm font-semibold"
            />
          )}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <TrophyIcon className="size-4 shrink-0 text-warning" weight="fill" />
          <span className="font-bold tabular-nums text-white">
            {giveaway.winnerCount}
          </span>
        </span>
      </div>

      <Button
        className="mt-4 w-full"
        variant={entered ? "secondary" : "primary"}
        isDisabled={!started || ended}
        onPress={() => onSelect(giveaway.id)}
      >
        {actionLabel}
      </Button>
    </div>
  );
}
