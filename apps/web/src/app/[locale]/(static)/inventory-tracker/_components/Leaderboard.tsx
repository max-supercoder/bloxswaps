"use client";

import type { LeaderboardEntryResponseDto } from "@bloxswaps/dto";
import { cn, Spinner } from "@heroui/react";
import { TrophyIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useInventoryLeaderboard } from "@web/src/hooks/leaderboard/useLeaderboard";
import { Link } from "@web/src/i18n/navigation";
import { fetchRobloxAvatars } from "@web/src/utils/roblox";
import { Decimal } from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";

const RANK_COLORS: Record<number, string> = {
  1: "text-yellow-400",
  2: "text-gray-300",
  3: "text-amber-600",
};

function formatValue(value: Decimal | number | string) {
  return new Decimal(String(value)).toNumber().toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function Leaderboard({
  initialEntries,
}: {
  initialEntries?: LeaderboardEntryResponseDto[];
}) {
  const t = useTranslations("INVENTORY_TRACKER.LEADERBOARD");
  const { data: entries, isLoading } = useInventoryLeaderboard(initialEntries);

  const { data: avatars } = useQuery({
    queryKey: ["leaderboard", "avatars", entries?.map((e) => e.robloxUserId)],
    queryFn: () =>
      fetchRobloxAvatars((entries ?? []).map((e) => e.robloxUserId)),
    enabled: !!entries?.length,
    staleTime: 3600_000,
  });

  return (
    <section className="w-full">
      <div className="mb-4 flex items-center gap-2">
        <TrophyIcon className="h-5 w-5 text-accent" weight="duotone" />
        <h2 className="text-lg font-semibold text-white">{t("TITLE")}</h2>
      </div>
      <p className="mb-4 text-sm text-foreground/50">{t("SUBTITLE")}</p>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Spinner color="danger" size="lg" />
        </div>
      ) : entries && entries.length > 0 ? (
        <div className="flex max-h-[300px] flex-col gap-1.5 overflow-y-auto pe-1 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[#1A1A1D]">
          {entries.map((entry) => {
            const avatarUrl = avatars?.[entry.robloxUserId];
            return (
              <Link
                className="flex items-center gap-3 rounded-xl border border-white/6 bg-white/[0.02] px-4 py-3 transition-colors hover:bg-white/[0.05]"
                href={{
                  pathname: "/users/[robloxUserId]",
                  params: { robloxUserId: entry.robloxUserId },
                }}
                key={entry.robloxUserId}
              >
                <span
                  className={cn(
                    "w-6 shrink-0 text-center text-sm font-bold tabular-nums",
                    RANK_COLORS[entry.rank] ?? "text-foreground/40",
                  )}
                >
                  {entry.rank}
                </span>
                {avatarUrl ? (
                  <Image
                    alt={entry.robloxDisplayName}
                    className="h-9 w-9 rounded-lg border border-white/10"
                    height={36}
                    src={avatarUrl}
                    width={36}
                  />
                ) : (
                  <div className="h-9 w-9 rounded-lg bg-white/5" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {entry.robloxDisplayName}
                  </p>
                  <p className="truncate text-xs text-foreground/40">
                    @{entry.robloxUsername}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <CoinIcon className="h-4 w-4 text-accent" />
                  <span className="text-sm font-bold text-white tabular-nums">
                    {formatValue(entry.totalInventoryValue)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-white/6 bg-white/[0.02] py-12 text-center">
          <p className="text-foreground/40">{t("EMPTY")}</p>
        </div>
      )}
    </section>
  );
}
