"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import { GiftIcon, TrophyIcon, UsersThreeIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import {
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import { useSiteItemsMap } from "@web/src/hooks/inventory/useSiteItemsMap";
import type { SiteItemMeta } from "@web/src/lib/cache/site-items-store";
import { useAuthStore } from "@web/src/stores/auth";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { GiveawayCountdown } from "./GiveawayCountdown";
import { GiveawayTaskItem } from "./GiveawayTaskItem";

function PrizeItem({
  meta,
  quantity,
  fallbackName,
}: {
  meta?: SiteItemMeta;
  quantity: number;
  fallbackName: string;
}) {
  const rarity = meta?.rarity ?? "";
  return (
    <div
      className="relative flex aspect-square flex-col overflow-hidden rounded-lg border-b-2"
      style={{
        background: getRarityGradient(rarity),
        borderColor: getRarityColor(rarity),
      }}
    >
      {quantity > 1 && (
        <span className="absolute right-1 top-1 z-10 rounded bg-black/50 px-1 text-[10px] font-semibold text-white/90">
          x{quantity}
        </span>
      )}
      <div className="absolute inset-x-4 top-3 bottom-9">
        <Image
          alt={meta?.displayName ?? fallbackName}
          className="object-contain"
          fill
          quality={70}
          sizes="(max-width: 768px) 30vw, 140px"
          src={meta?.image || fallbackImage}
        />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-2 pb-1.5 pt-4">
        <p className="line-clamp-1 text-[11px] font-semibold text-white/90">
          {meta?.displayName ?? fallbackName}
        </p>
      </div>
    </div>
  );
}

function PrizeShowcase({ items }: { items: GiveawayResponseDto["items"] }) {
  const t = useTranslations("GIVEAWAY.CARD");
  const itemsMap = useSiteItemsMap();

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <GiftIcon size={16} weight="duotone" className="text-accent" />
        <h3 className="text-sm font-semibold text-white">{t("PRIZES")}</h3>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {items.map((item) => (
          <PrizeItem
            key={item.itemDetailsId}
            meta={itemsMap.get(item.itemDetailsId)}
            quantity={item.quantity}
            fallbackName={item.itemDetailsId}
          />
        ))}
      </div>
    </div>
  );
}

function EntriesProgress({ earned, total }: { earned: number; total: number }) {
  const t = useTranslations("GIVEAWAY.CARD");
  const percent = total === 0 ? 0 : Math.round((earned / total) * 100);
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-white/70">
          {t("ENTRIES_PROGRESS", {
            earned: String(earned),
            total: String(total),
          })}
        </span>
        <span className="font-semibold text-accent">{percent}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/8">
        <div
          className="h-full rounded-full bg-accent transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

interface Props {
  giveaway: GiveawayResponseDto;
}

export function GiveawayCard({ giveaway }: Props) {
  const t = useTranslations("GIVEAWAY.CARD");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [ended, setEnded] = useState(false);

  const totalEntries = giveaway.tasks.reduce(
    (sum, task) => sum + task.entries,
    0,
  );
  const earnedEntries = giveaway.tasks.reduce(
    (sum, task) => (task.completed ? sum + task.entries : sum),
    0,
  );

  return (
    <article className="overflow-hidden rounded-2xl border border-white/8 bg-overlay">
      <div className="flex flex-col gap-3 border-b border-white/6 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 text-sm text-white/70">
          <span className="inline-flex items-center gap-1.5">
            <TrophyIcon size={16} weight="duotone" className="text-amber-400" />
            {t("WINNERS", { count: giveaway.winnerCount })}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UsersThreeIcon
              size={16}
              weight="duotone"
              className="text-white/50"
            />
            {t("TOTAL_ENTRIES", { count: totalEntries })}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-white/40">
            {ended ? t("ENDED") : t("ENDS_IN")}
          </span>
          <GiveawayCountdown
            endsAt={giveaway.endsAt}
            onEnded={() => setEnded(true)}
          />
        </div>
      </div>

      <div className="grid gap-6 p-4 lg:grid-cols-2">
        <PrizeShowcase items={giveaway.items} />

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              {t("TASKS_TITLE")}
            </h3>
          </div>

          {isAuthenticated && (
            <EntriesProgress earned={earnedEntries} total={totalEntries} />
          )}

          <div className={cn("flex flex-col gap-2")}>
            {giveaway.tasks.map((task) => (
              <GiveawayTaskItem key={task.id} task={task} isActive={!ended} />
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
