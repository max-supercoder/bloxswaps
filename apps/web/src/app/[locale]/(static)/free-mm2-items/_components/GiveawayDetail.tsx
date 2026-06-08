"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { cn, Modal } from "@heroui/react";
import { TicketIcon, TimerIcon, TrophyIcon } from "@phosphor-icons/react";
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

// Gold / silver / bronze for the top three winners, matching the leaderboard.
const MEDAL_COLORS = ["#fbbf24", "#cbd5e1", "#d97706"] as const;

interface Props {
  giveaway: GiveawayResponseDto | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-2 py-4 text-center">
      <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <span className="text-xl font-black tabular-nums text-white">
        {value}
      </span>
    </div>
  );
}

function EntriesProgress({ earned, max }: { earned: number; max: number }) {
  const t = useTranslations("GIVEAWAY.DETAIL");
  const pct = max > 0 ? Math.min(100, Math.round((earned / max) * 100)) : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-bold text-white">{t("TASKS_TITLE")}</h3>
        <span className="text-xs font-semibold tabular-nums text-muted">
          <span className="text-accent">{earned}</span>/{max}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function WinnerRow({
  winner,
  rank,
  showRank,
  index,
}: {
  winner: Winner;
  rank: number;
  showRank: boolean;
  index: number;
}) {
  const { data: avatarUrl } = useQuery({
    queryKey: ["roblox-avatar", winner.user.robloxUserId],
    queryFn: () => fetchRobloxAvatar(winner.user.robloxUserId),
    enabled: !!winner.user.robloxUserId,
    staleTime: 3_600_000,
  });

  const medal = MEDAL_COLORS[rank - 1];
  const initial = winner.user.robloxDisplayName.charAt(0).toUpperCase();

  return (
    <div
      className="flex animate-slide-fade-in items-center gap-3 py-2.5"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div
        className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface text-sm font-black text-muted"
        style={medal ? { boxShadow: `inset 0 0 0 1.5px ${medal}` } : undefined}
      >
        {avatarUrl ? (
          <Image
            alt={winner.user.robloxDisplayName}
            className="object-cover"
            fill
            sizes="36px"
            src={avatarUrl}
          />
        ) : (
          initial
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-white">
          {winner.user.robloxDisplayName}
        </p>
        <p className="truncate text-xs text-muted">
          @{winner.user.robloxUsername}
        </p>
      </div>

      {showRank ? (
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-md text-xs font-black tabular-nums",
            medal ? "text-black" : "bg-surface text-muted",
          )}
          style={medal ? { backgroundColor: medal } : undefined}
        >
          {rank}
        </span>
      ) : (
        <TrophyIcon size={16} weight="fill" className="shrink-0 text-warning" />
      )}
    </div>
  );
}

function PrizeStrip({ giveaway }: { giveaway: GiveawayResponseDto }) {
  return (
    <div className="flex flex-wrap gap-2 px-6 py-3">
      {giveaway.items.map((item) => (
        <div
          key={item.itemDetailsId}
          className="relative size-12 shrink-0 rounded-lg bg-surface"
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
            <span className="absolute -end-1 -top-1 rounded bg-overlay px-1 text-[9px] font-bold tabular-nums text-foreground/90">
              ×{item.quantity}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function GiveawayDetailBody({ giveaway }: { giveaway: GiveawayResponseDto }) {
  const t = useTranslations("GIVEAWAY.DETAIL");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [ended, setEnded] = useState(false);

  const featured = giveaway.items[0];
  const featuredName =
    featured?.itemDetails?.displayName ?? featured?.itemDetailsId ?? "Prize";

  const earnedEntries = giveaway.tasks.reduce(
    (sum, task) => (task.completed ? sum + task.entries : sum),
    0,
  );
  const maxEntries = giveaway.tasks.reduce(
    (sum, task) => sum + task.entries,
    0,
  );

  const closed = ended || new Date(giveaway.endsAt).getTime() <= Date.now();
  const winners = giveaway.winners ?? [];
  const showRank = giveaway.winnerCount > 1 || winners.length > 1;
  const minsSinceEnd =
    (Date.now() - new Date(giveaway.endsAt).getTime()) / 60_000;

  return (
    <div className="flex max-h-[90vh] flex-col">
      <GiveawayPrizeShowcase
        itemDetails={featured?.itemDetails}
        name={featuredName}
        quantity={featured?.quantity ?? 1}
        variant="detail"
      />

      <div className="flex-1 overflow-y-auto">
        {giveaway.items.length > 1 ? <PrizeStrip giveaway={giveaway} /> : null}

        <div className="grid grid-cols-3 divide-x divide-separator border-y border-border">
          <Stat
            icon={<TicketIcon className="size-3.5 text-accent" weight="fill" />}
            label={t("YOUR_ENTRIES")}
            value={isAuthenticated ? earnedEntries : 0}
          />
          <Stat
            icon={<TimerIcon className="size-3.5 text-muted" weight="fill" />}
            label={t("TIME_LEFT")}
            value={
              closed ? (
                <span className="text-white/60">{t("ENDED")}</span>
              ) : (
                <GiveawayCountdown
                  endsAt={giveaway.endsAt}
                  variant="compact"
                  onEnded={() => setEnded(true)}
                />
              )
            }
          />
          <Stat
            icon={
              <TrophyIcon className="size-3.5 text-warning" weight="fill" />
            }
            label={t("WINNERS")}
            value={giveaway.winnerCount}
          />
        </div>

        <div className="p-6">
          {closed ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <TrophyIcon size={18} weight="fill" className="text-warning" />
                <h3 className="text-sm font-bold text-white">
                  {t("WINNERS_TITLE")}
                </h3>
              </div>

              {winners.length === 0 ? (
                <p className="text-xs text-muted">
                  {minsSinceEnd > 2 ? t("NO_WINNERS") : t("WINNERS_PENDING")}
                </p>
              ) : (
                <div className="divide-y divide-separator">
                  {winners.map((winner, index) => (
                    <WinnerRow
                      key={winner.user.robloxUserId}
                      winner={winner}
                      rank={index + 1}
                      showRank={showRank}
                      index={index}
                    />
                  ))}
                </div>
              )}

              <p className="pt-1 text-center text-[11px] text-muted">
                {t("ENDED_NOTICE")}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <EntriesProgress earned={earnedEntries} max={maxEntries} />
              <div className="divide-y divide-separator">
                {giveaway.tasks.map((task) => (
                  <GiveawayTaskItem key={task.id} task={task} isActive />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function GiveawayDetail({ giveaway, isOpen, onOpenChange }: Props) {
  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="opaque"
        onOpenChange={onOpenChange}
      >
        <Modal.Container size="lg" placement="center">
          <Modal.Dialog className="w-full max-w-xl bg-overlay p-0 rounded-2xl">
            <Modal.CloseTrigger />
            {giveaway ? <GiveawayDetailBody giveaway={giveaway} /> : null}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
