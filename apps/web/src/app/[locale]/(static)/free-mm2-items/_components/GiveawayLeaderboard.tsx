"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import {
  CrownIcon,
  FireIcon,
  LightningIcon,
  MedalIcon,
  TicketIcon,
  TrophyIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import { motion } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { GiveawayCountdown } from "./GiveawayCountdown";

// Gold / silver / bronze for the top three ranks.
const MEDAL_COLORS = ["#fbbf24", "#cbd5e1", "#d97706"] as const;

type Entry = {
  giveaway: GiveawayResponseDto;
  rank: number;
  value: Decimal;
  entries: number;
};

function featuredPrize(g: GiveawayResponseDto) {
  return g.items[0];
}

function giveawayValue(g: GiveawayResponseDto): Decimal {
  return g.items.reduce((sum, item) => {
    const marketPrice = item.itemDetails?.currentPrices?.marketPrice;
    if (!marketPrice) return sum;
    return sum.add(new Decimal(marketPrice).mul(item.quantity));
  }, new Decimal(0));
}

// Max entries a player can earn = sum of every task's entry reward.
function maxEntries(g: GiveawayResponseDto): number {
  return g.tasks.reduce((sum, task) => sum + task.entries, 0);
}

function isEnded(g: GiveawayResponseDto): boolean {
  return new Date(g.endsAt).getTime() <= Date.now();
}

function buildEntries(giveaways: GiveawayResponseDto[]): Entry[] {
  return giveaways
    .map((giveaway) => ({
      giveaway,
      value: giveawayValue(giveaway),
      entries: maxEntries(giveaway),
      rank: 0,
    }))
    .sort((a, b) => b.value.comparedTo(a.value))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

interface Props {
  giveaways: GiveawayResponseDto[];
  onSelect: (id: number) => void;
}

export function GiveawayLeaderboard({ giveaways, onSelect }: Props) {
  const t = useTranslations("GIVEAWAY.LEADERBOARD");

  const ranked = buildEntries(giveaways);
  const top = ranked[0];
  if (!top) return null;

  const maxValue = Decimal.max(1, ...ranked.map((r) => r.value)).toNumber();
  const maxEntryCount = Math.max(1, ...ranked.map((r) => r.entries));

  // Visual podium order: #2 left, #1 center, #3 right.
  const podium = [
    { slot: "second", entry: ranked[1], height: "h-44", delay: 0.05 },
    { slot: "first", entry: ranked[0], height: "h-56", delay: 0 },
    { slot: "third", entry: ranked[2], height: "h-36", delay: 0.1 },
  ];

  return (
    <div>
      <LeaderboardHeader entries={ranked} />

      <section className="mt-10">
        <SectionHeading
          icon={<TrophyIcon className="size-5 text-warning" weight="fill" />}
          title={t("TOP_PRIZES")}
          note={t("RANKED_BY_VALUE")}
        />
        <div className="mt-5 grid grid-cols-3 items-end gap-2 sm:gap-4">
          {podium.map(({ slot, entry, height, delay }) =>
            entry ? (
              <PodiumBlock
                key={slot}
                entry={entry}
                heightClass={height}
                delay={delay}
                onSelect={onSelect}
              />
            ) : (
              <div key={slot} />
            ),
          )}
        </div>
      </section>

      <section className="mt-12">
        <SectionHeading
          icon={<MedalIcon className="size-5 text-accent" weight="fill" />}
          title={t("TITLE")}
          note={t("COUNT", { count: ranked.length })}
        />

        <div className="mt-4 hidden grid-cols-[2.5rem_1fr_9rem_9rem_5rem_8rem_5.5rem] gap-3 px-4 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted md:grid">
          <span>#</span>
          <span>{t("COL_PRIZE")}</span>
          <span>{t("COL_VALUE")}</span>
          <span>{t("COL_ENTRIES")}</span>
          <span>{t("COL_WINNERS")}</span>
          <span>{t("COL_ENDS")}</span>
          <span className="text-right">{t("ENTER")}</span>
        </div>

        <div className="mt-2 flex flex-col gap-2 md:mt-0">
          {ranked.map((entry, index) => (
            <LeaderboardRow
              key={entry.giveaway.id}
              entry={entry}
              index={index}
              maxValue={maxValue}
              maxEntryCount={maxEntryCount}
              onSelect={onSelect}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function SectionHeading({
  icon,
  title,
  note,
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
}) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <h2 className="text-lg font-bold tracking-tight text-white">{title}</h2>
      <span className="text-sm text-muted">{note}</span>
    </div>
  );
}

function LeaderboardHeader({ entries }: { entries: Entry[] }) {
  const t = useTranslations("GIVEAWAY.LEADERBOARD");
  const tg = useTranslations("GIVEAWAY.HERO");

  const winnersDrawing = entries.reduce(
    (sum, e) => sum + e.giveaway.winnerCount,
    0,
  );
  const active = entries.filter((e) => !isEnded(e.giveaway));
  const liveEntries = active.reduce((sum, e) => sum + e.entries, 0);

  return (
    <header className="overflow-hidden rounded-2xl border border-border bg-linear-to-br from-surface to-surface-secondary p-6 sm:p-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
            <LightningIcon className="size-3.5" weight="fill" />
            {t("BADGE")}
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            {tg("TITLE")}
          </h1>
          <p className="mt-1.5 max-w-md text-sm text-muted">{tg("SUBTITLE")}</p>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <Stat
            icon={<TrophyIcon className="size-4 text-warning" weight="fill" />}
            label={t("WINNERS")}
            value={winnersDrawing.toLocaleString()}
          />
          <Stat
            icon={<TicketIcon className="size-4 text-danger" weight="fill" />}
            label={t("LIVE_ENTRIES")}
            value={liveEntries.toLocaleString()}
          />
          <Stat
            icon={<FireIcon className="size-4 text-orange-500" weight="fill" />}
            label={t("ACTIVE")}
            value={active.length.toLocaleString()}
          />
        </div>
      </div>
    </header>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-2 rounded-xl border border-white/[0.06] bg-black/40 px-3.5 py-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        <span className="shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="text-xl font-black tabular-nums text-white sm:text-2xl">
        {value}
      </div>
    </div>
  );
}

function PrizeImage({
  giveaway,
  className,
  sizes,
}: {
  giveaway: GiveawayResponseDto;
  className?: string;
  sizes: string;
}) {
  const prize = featuredPrize(giveaway);
  return (
    <Image
      alt={prize?.itemDetails?.displayName ?? "Prize"}
      src={prize?.itemDetails?.image || fallbackImage}
      fill
      sizes={sizes}
      className={cn("object-contain p-1", className)}
    />
  );
}

function prizeName(giveaway: GiveawayResponseDto): string {
  const prize = featuredPrize(giveaway);
  return prize?.itemDetails?.displayName ?? prize?.itemDetailsId ?? "Prize";
}

function PodiumBlock({
  entry,
  heightClass,
  delay,
  onSelect,
}: {
  entry: Entry;
  heightClass: string;
  delay: number;
  onSelect: (id: number) => void;
}) {
  const { giveaway } = entry;
  const prize = featuredPrize(giveaway);
  const color = getRarityColor(prize?.itemDetails?.rarity ?? "");
  const medal = MEDAL_COLORS[entry.rank - 1] ?? "#cbd5e1";
  const isTop = entry.rank === 1;
  const ended = isEnded(giveaway);

  return (
    <motion.button
      type="button"
      onClick={() => onSelect(giveaway.id)}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: "spring", stiffness: 220, damping: 24 }}
      className="group flex flex-col items-center text-center outline-none"
    >
      <div className="relative mb-3 flex flex-col items-center">
        {isTop ? (
          <CrownIcon
            className="mb-1 size-6 text-warning drop-shadow"
            weight="fill"
          />
        ) : null}
        <div
          className={cn(
            "relative grid place-items-center rounded-2xl border bg-overlay transition-transform group-hover:-translate-y-0.5",
            isTop ? "size-24 sm:size-28" : "size-16 sm:size-20",
          )}
          style={{
            borderColor: `${color}66`,
            boxShadow: `0 0 28px -6px ${color}80`,
          }}
        >
          <div className="relative size-3/4">
            <PrizeImage
              giveaway={giveaway}
              sizes="112px"
              className="drop-shadow-lg"
            />
          </div>
          <span
            className="absolute -left-2 -top-2 grid size-7 place-items-center rounded-full text-xs font-black text-black shadow"
            style={{ backgroundColor: medal }}
          >
            {entry.rank}
          </span>
        </div>
      </div>

      <p
        className={cn(
          "max-w-full truncate font-bold text-white",
          isTop ? "text-base" : "text-sm",
        )}
      >
        {prizeName(giveaway)}
      </p>
      <div className="mt-0.5 flex items-center gap-1 text-sm font-bold tabular-nums text-warning">
        <CoinIcon className="size-3.5" />
        {abbreviatePrice(entry.value.toString())}
      </div>

      <div
        className={cn(
          "mt-3 flex w-full flex-col items-center justify-end rounded-t-xl border-x border-t px-2 pb-3 pt-3",
          heightClass,
        )}
        style={{
          borderColor: `${medal}55`,
          backgroundImage: `linear-gradient(180deg, ${color}22, transparent 70%)`,
        }}
      >
        <span
          className="text-3xl font-black tabular-nums sm:text-4xl"
          style={{ color: medal }}
        >
          {entry.rank}
        </span>
        <div className="mt-1 text-[11px] font-semibold text-muted">
          {ended ? (
            <EndedLabel />
          ) : (
            <GiveawayCountdown
              endsAt={giveaway.endsAt}
              variant="compact"
              className="text-[11px] font-semibold text-muted"
            />
          )}
        </div>
      </div>
    </motion.button>
  );
}

function LeaderboardRow({
  entry,
  index,
  maxValue,
  maxEntryCount,
  onSelect,
}: {
  entry: Entry;
  index: number;
  maxValue: number;
  maxEntryCount: number;
  onSelect: (id: number) => void;
}) {
  const t = useTranslations("GIVEAWAY.LEADERBOARD");
  const { giveaway } = entry;
  const prize = featuredPrize(giveaway);
  const color = getRarityColor(prize?.itemDetails?.rarity ?? "");
  const rarity = prize?.itemDetails?.rarity ?? "";
  const quantity = prize?.quantity ?? 1;
  const valuePct = Math.max(
    6,
    Math.round((entry.value.toNumber() / maxValue) * 100),
  );
  const entryPct = Math.max(
    6,
    Math.round((entry.entries / maxEntryCount) * 100),
  );
  const isTop3 = entry.rank <= 3;
  const ended = isEnded(giveaway);

  return (
    <motion.button
      type="button"
      layout
      onClick={() => onSelect(giveaway.id)}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.3 }}
      className={cn(
        "group grid w-full grid-cols-[2rem_1fr_auto] items-center gap-3 rounded-lg border border-border px-3 py-3 text-left outline-none transition-colors md:grid-cols-[2.5rem_1fr_9rem_9rem_5rem_8rem_5.5rem] md:px-4",
        isTop3
          ? "bg-surface-secondary hover:bg-surface-tertiary"
          : "bg-surface hover:bg-surface-secondary",
      )}
    >
      <div className="flex items-center justify-center">
        <span
          className={cn(
            "grid size-7 place-items-center rounded-lg text-sm font-black tabular-nums",
            isTop3
              ? "bg-surface-secondary text-white"
              : "bg-background/60 text-muted",
          )}
        >
          {entry.rank}
        </span>
      </div>

      <div className="flex min-w-0 items-center gap-3">
        <div className="relative size-11 shrink-0 rounded-lg border border-border bg-overlay">
          <PrizeImage giveaway={giveaway} sizes="44px" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">
            {prizeName(giveaway)}
            {quantity > 1 ? (
              <span className="ml-1 text-muted">×{quantity}</span>
            ) : null}
          </p>
          {rarity ? (
            <span className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted">
              <span
                className="size-1.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              {rarity}
            </span>
          ) : null}
        </div>
      </div>

      <div className="hidden flex-col gap-1 md:flex">
        <div className="flex items-center gap-1 text-xs font-bold tabular-nums text-foreground">
          <CoinIcon className="size-3" />
          {abbreviatePrice(entry.value.toString())}
        </div>
        <Bar pct={valuePct} className="bg-muted" />
      </div>

      <div className="hidden flex-col gap-1 md:flex">
        <div className="flex items-center gap-1 text-xs font-bold tabular-nums text-foreground">
          <TicketIcon className="size-3.5 text-muted" weight="fill" />
          {t("MAX_ENTRIES", { count: String(entry.entries) })}
        </div>
        <Bar pct={entryPct} className="bg-muted" />
      </div>

      <div className="hidden items-center gap-1 text-sm font-semibold text-muted md:flex">
        <UsersThreeIcon className="size-4" weight="fill" />
        {giveaway.winnerCount}
      </div>

      <div className="hidden items-center text-sm font-semibold tabular-nums text-muted md:flex">
        {ended ? (
          <EndedLabel />
        ) : (
          <GiveawayCountdown
            endsAt={giveaway.endsAt}
            variant="compact"
            className="text-sm"
          />
        )}
      </div>

      <div className="flex justify-end">
        <span className="inline-flex h-8 items-center rounded-lg bg-accent px-4 text-xs font-bold text-accent-foreground transition-transform group-hover:scale-[1.04]">
          {t("ENTER")}
        </span>
      </div>

      <div className="col-span-3 flex items-center justify-between gap-2 border-t border-separator pt-2 md:hidden">
        <span className="flex items-center gap-1 text-xs font-bold text-foreground">
          <CoinIcon className="size-3" />
          {abbreviatePrice(entry.value.toString())}
        </span>
        <span className="flex items-center gap-1 text-xs font-semibold text-muted">
          <TicketIcon className="size-3.5" weight="fill" />
          {t("MAX_ENTRIES", { count: String(entry.entries) })}
        </span>
        <span className="flex items-center text-xs font-semibold tabular-nums text-muted">
          {ended ? (
            <EndedLabel />
          ) : (
            <GiveawayCountdown
              endsAt={giveaway.endsAt}
              variant="compact"
              className="text-xs"
            />
          )}
        </span>
      </div>
    </motion.button>
  );
}

function Bar({ pct, className }: { pct: number; className: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
      <motion.div
        className={cn("h-full rounded-full", className)}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.6 }}
      />
    </div>
  );
}

function EndedLabel() {
  const t = useTranslations("GIVEAWAY.DETAIL");
  return <span className="text-muted">{t("ENDED")}</span>;
}
