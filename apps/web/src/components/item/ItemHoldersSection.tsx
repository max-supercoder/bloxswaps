"use client";

import type {
  ItemHolderResponseDto,
  ItemHoldersResponseDto,
  ItemSupplyResponseDto,
} from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import { CrownIcon } from "@phosphor-icons/react";
import { useItemHolders } from "@web/src/hooks/itemDatabase/useItemDatabaseQueries";
import { useRobloxAvatar } from "@web/src/hooks/util/useRobloxAvatar";
import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import { useTranslations } from "next-intl";

const RANK_COLORS = ["#FFD700", "#C0C0C0", "#CD7F32"];
const SKELETON_ROWS = ["a", "b", "c", "d", "e"];

type Props = {
  itemId: ItemSupplyResponseDto["id"];
  // Server-rendered totals shown until the live holders query resolves
  circulatingSupplyFallback?: number;
  holderCountFallback?: number;
  initialHolders?: ItemHoldersResponseDto;
};

export default function ItemHoldersSection({
  itemId,
  circulatingSupplyFallback = 0,
  holderCountFallback = 0,
  initialHolders,
}: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.HOLDERS");
  const { data: holdersData, isLoading } = useItemHolders(
    itemId,
    initialHolders,
  );

  const circulatingSupply =
    holdersData?.circulatingSupply ?? circulatingSupplyFallback;
  const holderCount = holdersData?.holderCount ?? holderCountFallback;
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
    <div className="flex flex-col lg:absolute lg:inset-0">
      <div className="flex shrink-0 overflow-hidden rounded-lg border border-border bg-overlay">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={cn(
              "flex flex-1 flex-col justify-center px-2 py-3 text-center sm:px-4",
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

      <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-overlay">
        <div className="shrink-0 px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CrownIcon size={22} weight="fill" className="text-accent" />
              <h2 className="text-lg font-bold text-white">
                {t("TOP_HOLDERS")}
              </h2>
            </div>
            {!isLoading && holders.length > 0 && (
              <span className="shrink-0 text-[11px] font-medium uppercase tracking-wider tabular-nums text-white/35">
                {holders.length} {t("HOLDERS")}
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-white/45">{t("PUBLIC_ONLY_NOTE")}</p>
        </div>

        {isLoading ? (
          <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-5 pb-5">
            {SKELETON_ROWS.map((id) => (
              <li
                key={id}
                className="h-12 shrink-0 animate-pulse rounded-md bg-white/4"
              />
            ))}
          </ul>
        ) : holders.length === 0 ? (
          <p className="grid flex-1 place-items-center px-5 py-16 text-center text-sm text-white/50">
            {t("NO_HOLDERS")}
          </p>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col border-t border-separator">
            <div className="flex shrink-0 items-center gap-3 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-white/30">
              <span className="w-4 text-center">#</span>
              <span className="flex-1">{t("HOLDER_COLUMN")}</span>
              <span className="hidden w-28 sm:block">{t("SHARE_COLUMN")}</span>
              <span className="w-16 text-right">{t("OWNED_COLUMN")}</span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin [scrollbar-color:rgba(255,255,255,0.15)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/15 [&::-webkit-scrollbar-track]:bg-transparent">
              {holders.map((holder, index) => {
                const name = holder.robloxDisplayName || holder.robloxUsername;
                const share =
                  circulatingSupply > 0
                    ? (holder.quantity / circulatingSupply) * 100
                    : 0;
                const shareLabel =
                  share >= 10 ? Math.round(share) : Math.round(share * 10) / 10;
                const medal = RANK_COLORS[index];
                const filled = Math.max(1, Math.round((share / 100) * 10));
                return (
                  <Link
                    key={holder.robloxUsername}
                    href={{
                      pathname: "/users/[username]",
                      params: { username: holder.robloxUsername },
                    }}
                    className="group flex animate-slide-fade-in items-center gap-3 border-t border-separator px-3 py-2 transition-colors hover:bg-white/4"
                    style={{ animationDelay: `${0.03 * index}s` }}
                  >
                    <span
                      className="w-4 text-center text-xs font-bold tabular-nums"
                      style={{ color: medal ?? "rgba(255,255,255,0.4)" }}
                    >
                      {index + 1}
                    </span>
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <HolderAvatar userId={holder.robloxUserId} name={name} />
                      <p className="truncate text-sm font-medium text-white">
                        {name}
                      </p>
                    </div>
                    <div className="hidden w-36 items-center gap-2.5 sm:flex">
                      <span className="flex gap-1">
                        {Array.from({ length: 10 }).map((_, i) => (
                          <span
                            // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length static meter
                            key={i}
                            className={cn(
                              "size-2 rounded-[2px]",
                              i < filled ? "bg-white/70" : "bg-white/10",
                            )}
                          />
                        ))}
                      </span>
                      <span className="w-8 shrink-0 text-right text-[11px] tabular-nums text-white/40">
                        {shareLabel}%
                      </span>
                    </div>
                    <span className="w-16 text-right text-sm font-bold tabular-nums text-white">
                      {holder.quantity.toLocaleString()}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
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
