"use client";

import type {
  ItemHolderResponseDto,
  ItemHoldersResponseDto,
  ItemSupplyResponseDto,
} from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import { ArrowSquareOutIcon, CrownIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import {
  CHROMA_BORDER,
  CHROMA_COLOR,
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import { useItemHolders } from "@web/src/hooks/itemDatabase/useItemDatabaseQueries";
import { useRobloxAvatar } from "@web/src/hooks/util/useRobloxAvatar";
import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

const RANK_COLORS = ["#FFD700", "#C0C0C0", "#CD7F32"];
const SKELETON_ROWS = ["a", "b", "c", "d", "e"];
const ROW_STAGGER = 0.06;

export default function Client({
  item,
  initialHolders,
  breadcrumbs,
}: {
  item: ItemSupplyResponseDto;
  initialHolders?: ItemHoldersResponseDto;
  breadcrumbs: ReactNode;
}) {
  const t = useTranslations("PAGES.ITEM_DATABASE.DETAIL");
  const { data: holdersData, isLoading } = useItemHolders(
    item.id,
    initialHolders,
  );

  const rarity = (item.rarity || "").toUpperCase();
  const rarityColor = item.chroma ? CHROMA_COLOR : getRarityColor(rarity);
  const rarityGradient = getRarityGradient(rarity);
  const displayName = item.chroma
    ? `Chroma ${item.displayName}`
    : item.displayName;

  const circulatingSupply =
    holdersData?.circulatingSupply ?? item.circulatingSupply;
  const holderCount = holdersData?.holderCount ?? item.holderCount;
  const holders = holdersData?.holders ?? [];
  const avgPerOwner =
    holderCount > 0 ? Math.round(circulatingSupply / holderCount) : 0;

  const stats = [
    { label: t("CIRCULATING_SUPPLY"), value: circulatingSupply },
    { label: t("HOLDERS"), value: holderCount },
    ...(holderCount > 0
      ? [{ label: t("AVG_PER_OWNER"), value: avgPerOwner }]
      : []),
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      {breadcrumbs}

      <div className="mt-4 flex items-center gap-4 sm:gap-5">
        <div
          className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl sm:h-28 sm:w-28"
          style={{
            background: rarityGradient,
          }}
        >
          {item.chroma && (
            <div
              className="absolute inset-x-0 bottom-0 z-10 h-0.5"
              style={{ background: CHROMA_BORDER }}
            />
          )}
          <Image
            width={88}
            height={88}
            unoptimized
            alt={displayName}
            className="object-contain"
            src={item.image || fallbackImage}
          />
        </div>

        <div className="min-w-0">
          <p
            className="text-xs font-semibold uppercase tracking-wide"
            style={{ color: rarityColor }}
          >
            {item.rarity} · {item.type}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
            {displayName}
          </h1>
        </div>
      </div>

      <div className="mt-6 flex overflow-hidden rounded-lg border border-border bg-overlay">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={cn(
              "flex-1 px-4 py-3 text-center",
              index > 0 && "border-s border-separator",
            )}
          >
            <p className="text-lg font-semibold leading-none tabular-nums text-white">
              {stat.value.toLocaleString()}
            </p>
            <p className="mt-1.5 text-[11px] tracking-wide text-white/45">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8">
        <div className="flex items-center gap-2">
          <CrownIcon size={20} weight="duotone" className="text-accent" />
          <h2 className="text-lg font-semibold text-white">
            {t("TOP_HOLDERS")}
          </h2>
          {!isLoading && holders.length > 0 && (
            <span className="text-sm tabular-nums text-white/40">
              {holders.length}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-white/45">{t("PUBLIC_ONLY_NOTE")}</p>

        {isLoading ? (
          <ul className="mt-4 flex flex-col gap-2">
            {SKELETON_ROWS.map((id) => (
              <li
                key={id}
                className="h-15 animate-pulse rounded-lg bg-white/4"
              />
            ))}
          </ul>
        ) : holders.length === 0 ? (
          <p className="py-16 text-center text-sm text-white/50">
            {t("NO_HOLDERS")}
          </p>
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {holders.map((holder, index) => (
              <HolderRow
                key={holder.robloxUsername}
                holder={holder}
                rank={index + 1}
                index={index}
                share={
                  circulatingSupply > 0
                    ? (holder.quantity / circulatingSupply) * 100
                    : 0
                }
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function HolderRow({
  holder,
  rank,
  index,
  share,
}: {
  holder: ItemHolderResponseDto;
  rank: number;
  index: number;
  share: number;
}) {
  const medal = RANK_COLORS[rank - 1];
  const name = holder.robloxDisplayName || holder.robloxUsername;
  const shareLabel =
    share >= 10 ? Math.round(share) : Math.round(share * 10) / 10;

  return (
    <li
      className="animate-slide-fade-in"
      style={{ animationDelay: `${index * ROW_STAGGER}s` }}
    >
      <Link
        href={{
          pathname: "/users/[username]",
          params: { username: holder.robloxUsername },
        }}
        className="group flex items-center gap-3 rounded-lg border border-border bg-overlay px-3 py-2.5 transition-colors hover:border-white/12 hover:bg-white/4"
      >
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums"
          style={{
            backgroundColor: medal ? `${medal}22` : "rgba(255,255,255,0.05)",
            color: medal ?? "rgba(255,255,255,0.5)",
          }}
        >
          {rank}
        </span>

        <HolderAvatar userId={holder.robloxUserId} name={name} />

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <p className="truncate text-sm font-medium text-white">{name}</p>
            {holder.robloxDisplayName !== holder.robloxUsername && (
              <p className="hidden truncate text-xs text-white/40 sm:block">
                @{holder.robloxUsername}
              </p>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/8">
              <span
                className="block h-full rounded-full bg-white/60"
                style={{ width: `${Math.max(share, 2)}%` }}
              />
            </span>
            <span className="shrink-0 text-[11px] tabular-nums text-white/40">
              {shareLabel}%
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="text-sm font-bold tabular-nums text-white">
            {holder.quantity.toLocaleString()}
          </span>
          <ArrowSquareOutIcon
            size={14}
            className="text-white/25 transition-colors group-hover:text-white/60"
          />
        </div>
      </Link>
    </li>
  );
}

function HolderAvatar({
  userId,
  name,
}: {
  userId: ItemHolderResponseDto["robloxUserId"];
  name: string;
}) {
  const { data: url } = useRobloxAvatar(userId);

  return (
    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/5">
      {url ? (
        <Image
          src={url}
          alt={name}
          width={36}
          height={36}
          className="object-cover"
        />
      ) : (
        <span className="grid h-full w-full place-items-center text-xs font-semibold text-white/50">
          {name.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );
}
