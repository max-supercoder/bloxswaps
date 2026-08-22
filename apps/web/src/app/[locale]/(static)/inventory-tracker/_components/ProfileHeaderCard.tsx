"use client";

import type { User } from "@bloxswaps/database";
import type { UserProfileResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import {
  ArrowsLeftRightIcon,
  CheckIcon,
  CopyIcon,
  CubeIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import { env } from "@web/env.mts";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useCopyToClipboard } from "@web/src/hooks/util/useCopyToClipboard";
import { useRobloxAvatar } from "@web/src/hooks/util/useRobloxAvatar";
import { abbreviatePrice } from "@web/src/lib/utils";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export type ProfileIdentity = Pick<
  UserProfileResponseDto,
  "robloxUserId" | "robloxUsername" | "robloxDisplayName" | "avatarUrl"
>;

// Lookup actions stack in the header's action column, both on the same muted pill
export const PROFILE_ACTION_CLASS =
  "shrink-0 rounded-[15px] bg-grad-1 px-5 py-2.5 text-center text-sm font-medium text-muted/72 transition-colors hover:text-white";

// From env, not window.location: the server pass has no origin, and the URL is shared
export function profileShareUrl(robloxUserId: User["robloxUserId"]) {
  return `${env.NEXT_PUBLIC_SITE_DOMAIN.replace(/\/$/, "")}/users/${robloxUserId}`;
}

// Every stat is nullable: a private profile answers 403, so the card says "Hidden"
export default function ProfileHeaderCard({
  identity,
  itemCount,
  totalCompletedTrades,
  totalInventoryValue,
  totalValueTraded,
  actions,
}: {
  identity: ProfileIdentity;
  itemCount: number | null;
  totalCompletedTrades: UserProfileResponseDto["totalCompletedTrades"] | null;
  totalInventoryValue: UserProfileResponseDto["totalInventoryValue"] | null;
  totalValueTraded: UserProfileResponseDto["totalValueTraded"] | null;
  actions: ReactNode;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.PROFILE");
  const avatarUrl = useRobloxAvatar(identity.robloxUserId, identity.avatarUrl);
  const { isCopied, copy } = useCopyToClipboard();

  const shareUrl = profileShareUrl(identity.robloxUserId);
  const name = identity.robloxDisplayName || identity.robloxUsername;

  return (
    <section className="flex flex-wrap items-center gap-x-6 gap-y-6 rounded-2xl border border-border bg-overlay p-4 sm:gap-x-10 sm:p-6">
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:flex-none sm:gap-4">
        {avatarUrl ? (
          <Image
            alt={t("AVATAR_ALT", { name })}
            className="h-14 w-14 shrink-0 rounded-full border border-white/10 object-cover sm:h-[72px] sm:w-[72px]"
            height={72}
            src={avatarUrl}
            width={72}
          />
        ) : null}
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold text-white sm:text-3xl">
            {name}
          </h2>
          <button
            className="mt-1 flex max-w-full items-center gap-1.5 text-[13px] text-white/35 transition-colors hover:text-white/70"
            type="button"
            onClick={() => copy(shareUrl)}
          >
            <span className="truncate">
              {shareUrl.replace(/^https?:\/\//, "")}
            </span>
            {isCopied ? (
              <CheckIcon
                className="shrink-0 text-success"
                size={14}
                weight="bold"
              />
            ) : (
              <CopyIcon className="shrink-0" size={14} />
            )}
          </button>
          <span className="mt-2.5 inline-block rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
            @{identity.robloxUsername}
          </span>
        </div>
      </div>

      <div className="grid w-full min-w-0 grid-cols-2 gap-x-4 gap-y-5 sm:flex sm:w-auto sm:flex-nowrap sm:gap-x-6">
        <Stat
          icon={<CoinIcon className="h-5 w-5" />}
          label={t("INVENTORY_VALUE")}
          value={
            totalInventoryValue === null
              ? null
              : abbreviatePrice(totalInventoryValue.toString())
          }
        />
        <Stat
          icon={<ArrowsLeftRightIcon className="text-accent" size={20} />}
          label={t("COMPLETED_TRADES")}
          value={totalCompletedTrades?.toLocaleString() ?? null}
        />
        <Stat
          icon={<TrendUpIcon className="text-accent" size={20} />}
          label={t("VOLUME_TRADED")}
          value={
            totalValueTraded === null
              ? null
              : abbreviatePrice(totalValueTraded.toString())
          }
        />
        <Stat
          icon={<CubeIcon className="text-accent" size={20} />}
          label={t("ITEMS")}
          value={itemCount?.toLocaleString() ?? null}
        />
      </div>

      <div className="flex w-full shrink-0 justify-between items-end gap-3 sm:ms-auto sm:w-auto">
        {actions}
      </div>
    </section>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string | null;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.PROFILE");

  return (
    <div className="min-w-0 sm:shrink-0 sm:border-s sm:border-white/[0.06] sm:ps-6 sm:first:border-s-0 sm:first:ps-0">
      <p className="whitespace-nowrap text-xs text-white/35">{label}</p>
      <p
        className={cn(
          "mt-1.5 flex items-center gap-2 text-xl font-bold tabular-nums sm:text-2xl",
          value === null ? "text-white/25" : "text-white",
        )}
      >
        {value === null ? t("HIDDEN") : icon}
        {value}
      </p>
    </div>
  );
}

export function CopyProfileLinkButton({
  robloxUserId,
}: {
  robloxUserId: User["robloxUserId"];
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.PROFILE");
  const { isCopied, copy } = useCopyToClipboard();

  return (
    <button
      className={PROFILE_ACTION_CLASS}
      type="button"
      onClick={() => copy(profileShareUrl(robloxUserId))}
    >
      {isCopied ? t("LINK_COPIED") : t("COPY_PROFILE_LINK")}
    </button>
  );
}
