"use client";

import { TrophyIcon } from "@phosphor-icons/react";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import { useTranslations } from "next-intl";

interface RecentWinner {
  id: string;
  displayName: string;
  initial: string;
  prize: string;
  value: number;
  avatarColor: string;
}

// Placeholder feed until a recent-winners endpoint exists. The active-giveaways
// query only returns live giveaways, so past winners are hardcoded for now.
// TODO: replace with real recent-winner data from the API.
const RECENT_WINNERS: RecentWinner[] = [
  {
    id: "1",
    displayName: "Velocity",
    initial: "V",
    prize: "Chroma Batwing",
    value: 42000,
    avatarColor: "#a855f7",
  },
  {
    id: "2",
    displayName: "bloxqueen",
    initial: "B",
    prize: "Batwing",
    value: 14000,
    avatarColor: "#ec4899",
  },
  {
    id: "3",
    displayName: "trade_king",
    initial: "T",
    prize: "Darkbringer",
    value: 9000,
    avatarColor: "#3b82f6",
  },
  {
    id: "4",
    displayName: "frostbite",
    initial: "F",
    prize: "Vampire's Axe",
    value: 6500,
    avatarColor: "#06b6d4",
  },
  {
    id: "5",
    displayName: "mm2_pro",
    initial: "M",
    prize: "Vampire's Gun",
    value: 4800,
    avatarColor: "#f59e0b",
  },
  {
    id: "6",
    displayName: "nova",
    initial: "N",
    prize: "Godly Bundle",
    value: 3000,
    avatarColor: "#10b981",
  },
  {
    id: "7",
    displayName: "shadowmint",
    initial: "S",
    prize: "Batwing",
    value: 14000,
    avatarColor: "#ef4444",
  },
  {
    id: "8",
    displayName: "pixelwitch",
    initial: "P",
    prize: "Darkbringer",
    value: 9000,
    avatarColor: "#8b5cf6",
  },
];

export function RecentWinners() {
  const t = useTranslations("GIVEAWAY.RECENT_WINNERS");

  return (
    <section className="mt-14">
      <div className="mb-5 flex items-center gap-2">
        <TrophyIcon className="size-6 text-warning" weight="fill" />
        <h2 className="text-xl font-black tracking-tight text-white">
          {t("TITLE")}
        </h2>
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {RECENT_WINNERS.map((winner, index) => (
          <li
            key={winner.id}
            className="flex animate-slide-fade-in items-center gap-3 rounded-xl border border-border bg-surface p-3"
            style={{ animationDelay: `${index * 40}ms` }}
          >
            <span
              className="grid size-11 shrink-0 place-items-center rounded-xl text-base font-black text-white"
              style={{
                background: `linear-gradient(135deg, ${winner.avatarColor}, ${winner.avatarColor}99)`,
                boxShadow: `0 0 20px -6px ${winner.avatarColor}`,
              }}
            >
              {winner.initial}
            </span>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">
                {winner.displayName}
              </p>
              <p className="truncate text-xs text-muted">
                {t("WON", { prize: winner.prize })}
              </p>
            </div>

            <span className="flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums text-white">
              <CoinIcon className="size-3.5" />
              {abbreviatePrice(String(winner.value))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
