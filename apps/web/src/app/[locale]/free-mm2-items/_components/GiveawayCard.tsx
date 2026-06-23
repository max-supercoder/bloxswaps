"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { Button } from "@heroui/react";
import { TicketIcon, TimerIcon, TrophyIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useGiveawayTaskCompletions } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { abbreviateCount, abbreviatePrice } from "@web/src/lib/utils";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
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
  const { data: completedTaskIds } = useGiveawayTaskCompletions(giveaway.id);

  const items = giveaway.items;
  const reduce = useReducedMotion();
  const shouldCycle = !reduce && items.length > 1;
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!shouldCycle) return;
    const id = window.setInterval(
      () => setActiveIndex((i) => (i + 1) % items.length),
      2600,
    );
    return () => window.clearInterval(id);
  }, [shouldCycle, items.length]);

  const activeItem = shouldCycle ? items[activeIndex] : prize;
  const activeColor = getRarityColor(activeItem?.itemDetails?.rarity ?? "");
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
        <AnimatePresence initial={false}>
          <motion.div
            key={shouldCycle ? activeIndex : "static"}
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-1/2 aspect-square w-3/4 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 blur-2xl"
              style={{ backgroundColor: activeColor }}
            />
            <div className="relative h-full w-full max-w-[190px] transition-transform duration-300 ease-out group-hover:scale-105">
              <Image
                alt={activeItem?.itemDetails?.displayName ?? "Prize"}
                src={activeItem?.itemDetails?.image || fallbackImage}
                fill
                sizes="190px"
                className="object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)]"
              />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <p className="truncate text-lg font-bold text-white">
        {title.hasMore ? t("PRIZES_MORE", { names: title.text }) : title.text}
      </p>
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
        <div className="flex items-center gap-3">
          {giveaway.totalEntries != null ? (
            <span className="inline-flex items-center gap-1.5">
              <TicketIcon
                className="size-4 shrink-0 text-accent"
                weight="fill"
              />
              <span className="font-bold tabular-nums text-white">
                {abbreviateCount(giveaway.totalEntries)}
              </span>
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5">
            <TrophyIcon
              className="size-4 shrink-0 text-warning"
              weight="fill"
            />
            <span className="font-bold tabular-nums text-white">
              {giveaway.winnerCount}
            </span>
          </span>
        </div>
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
