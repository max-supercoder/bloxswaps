"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { cn, Modal, Tooltip } from "@heroui/react";
import { TimerIcon, TrophyIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useRobloxAvatar } from "@web/src/hooks/util/useRobloxAvatar";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { GiveawayCountdown } from "./GiveawayCountdown";
import { GiveawayEntryPanel } from "./GiveawayEntryPanel";
import { GiveawayPrizeShowcase } from "./GiveawayPrizeShowcase";
import {
  giveawayValue,
  hasStarted,
  heroPrize,
  isEnded,
  prizeName,
} from "./giveaway-utils";

type Winner = NonNullable<GiveawayResponseDto["winners"]>[number];
type GiveawayItem = GiveawayResponseDto["items"][number];

// Gold / silver / bronze for the top three winners.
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
      <span className="text-lg font-bold tabular-nums text-white">{value}</span>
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
  const avatarUrl = useRobloxAvatar(
    winner.user.robloxUserId,
    winner.user.avatarUrl,
  );
  const medal = MEDAL_COLORS[rank - 1];
  const initial = winner.user.robloxDisplayName.charAt(0).toUpperCase();

  return (
    <div
      className="flex animate-slide-fade-in items-center gap-3 py-2.5"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div
        className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface text-sm font-bold text-muted"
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
            "grid size-6 shrink-0 place-items-center rounded-md text-xs font-bold tabular-nums",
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

function PrizeThumb({
  item,
  isSelected,
  onSelect,
}: {
  item: GiveawayItem;
  isSelected: boolean;
  onSelect: (itemDetailsId: GiveawayItem["itemDetailsId"]) => void;
}) {
  const name = item.itemDetails?.displayName ?? item.itemDetailsId;
  const marketPrice = item.itemDetails?.currentPrices?.marketPrice;
  const value = marketPrice
    ? new Decimal(marketPrice).mul(item.quantity)
    : null;
  const select = () => onSelect(item.itemDetailsId);

  return (
    <Tooltip delay={200}>
      <Tooltip.Trigger
        aria-label={name}
        aria-pressed={isSelected}
        className={cn(
          "relative size-12 shrink-0 cursor-pointer rounded-lg bg-surface outline-none ring-inset transition",
          isSelected
            ? "ring-2 ring-accent"
            : "ring-1 ring-border hover:ring-white/25",
        )}
        onClick={select}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            select();
          }
        }}
      >
        <Image
          alt={name}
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
      </Tooltip.Trigger>
      <Tooltip.Content className="rounded-lg border border-border bg-overlay/95 px-2.5 py-1.5 shadow-xl backdrop-blur-md">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium text-foreground">
            {name}
            {item.quantity > 1 ? (
              <span className="ml-1 text-foreground/60">× {item.quantity}</span>
            ) : null}
          </span>
          {value ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-foreground/60">
              <CoinIcon className="size-3" />
              {abbreviatePrice(value.toString())}
            </span>
          ) : null}
        </div>
      </Tooltip.Content>
    </Tooltip>
  );
}

function PrizeStrip({
  items,
  selectedId,
  onSelect,
}: {
  items: GiveawayItem[];
  selectedId: GiveawayItem["itemDetailsId"] | undefined;
  onSelect: (itemDetailsId: GiveawayItem["itemDetailsId"]) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 px-6 py-3">
      {items.map((item) => (
        <PrizeThumb
          key={item.itemDetailsId}
          item={item}
          isSelected={item.itemDetailsId === selectedId}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function GiveawayDetailBody({ giveaway }: { giveaway: GiveawayResponseDto }) {
  const t = useTranslations("GIVEAWAY.DETAIL");
  const [ended, setEnded] = useState(false);
  const [started, setStarted] = useState(() => hasStarted(giveaway));
  const [selectedId, setSelectedId] = useState<
    GiveawayItem["itemDetailsId"] | undefined
  >(() => heroPrize(giveaway)?.itemDetailsId);

  const selectedItem =
    giveaway.items.find((item) => item.itemDetailsId === selectedId) ??
    giveaway.items[0];
  const closed = ended || isEnded(giveaway);
  const isActive = started && !closed;
  const winners = giveaway.winners ?? [];
  const showRank = giveaway.winnerCount > 1 || winners.length > 1;
  const minsSinceEnd =
    (Date.now() - new Date(giveaway.endsAt).getTime()) / 60_000;

  return (
    <div className="flex max-h-[90vh] flex-col">
      <GiveawayPrizeShowcase
        itemDetails={selectedItem?.itemDetails}
        name={selectedItem?.itemDetails?.displayName ?? prizeName(giveaway)}
        quantity={selectedItem?.quantity ?? 1}
        variant="detail"
      />

      <div className="flex-1 overflow-y-auto">
        {giveaway.items.length > 1 ? (
          <PrizeStrip
            items={giveaway.items}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        ) : null}

        <div className="grid grid-cols-3 divide-x divide-separator border-y border-border">
          <Stat
            icon={<CoinIcon className="size-3.5" />}
            label={t("VALUE")}
            value={abbreviatePrice(giveawayValue(giveaway).toString())}
          />
          <Stat
            icon={<TimerIcon className="size-3.5 text-muted" weight="fill" />}
            label={started ? t("TIME_LEFT") : t("STARTS_IN")}
            value={
              !started ? (
                <GiveawayCountdown
                  endsAt={giveaway.startsAt}
                  variant="compact"
                  className="font-sans text-lg"
                  onEnded={() => setStarted(true)}
                />
              ) : closed ? (
                <span className="text-white/60">{t("ENDED")}</span>
              ) : (
                <GiveawayCountdown
                  endsAt={giveaway.endsAt}
                  variant="compact"
                  className="font-sans text-lg"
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
            <GiveawayEntryPanel giveaway={giveaway} isActive={isActive} />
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
          <Modal.Dialog className="w-full max-w-xl rounded-2xl bg-overlay p-0">
            <Modal.CloseTrigger />
            {giveaway ? <GiveawayDetailBody giveaway={giveaway} /> : null}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
