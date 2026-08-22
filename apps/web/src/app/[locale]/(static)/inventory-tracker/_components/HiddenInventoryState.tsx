"use client";

import { LockKeyIcon, ProhibitIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import { ItemRarity } from "@web/src/utils/constants";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useState } from "react";
import { PROFILE_ACTION_CLASS } from "./ProfileHeaderCard";

// Enough tiles to fill the blurred backdrop behind the notice at every breakpoint
const PLACEHOLDER_TILES = 30;

const PLACEHOLDER_COLORS = [
  ItemRarity.CHROMA,
  ItemRarity.GODLY,
  ItemRarity.LEGENDARY,
  ItemRarity.ANCIENT,
  ItemRarity.RARE,
].map(getRarityColor);

/** Header row, blurred stand-in grid, and the centred notice every hidden state shares. */
function HiddenInventoryShell({
  badge,
  children,
  heading,
  subheading,
}: {
  badge: string;
  children: ReactNode;
  heading: string;
  subheading: string;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.PRIVATE");

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-white">
            {heading}
          </h2>
          <p className="text-xs text-white/35">{subheading}</p>
        </div>
        <p className="text-xs text-white/35">{badge}</p>
      </div>

      <div className="relative overflow-hidden rounded-[20px]">
        <div
          aria-hidden
          className="grid scale-105 grid-cols-3 gap-px opacity-70 blur-[6px] sm:grid-cols-5 lg:grid-cols-10"
        >
          {Array.from({ length: PLACEHOLDER_TILES }, (_, index) => {
            const color = PLACEHOLDER_COLORS[index % PLACEHOLDER_COLORS.length];

            return (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length decorative backdrop
                key={index}
                className="relative aspect-square bg-overlay"
                style={{
                  backgroundImage: `radial-gradient(64% 81% at 50% 100%, ${color}cc 0%, transparent 100%)`,
                }}
              >
                <div className="absolute inset-x-[13.5%] top-[1.5%] aspect-square">
                  <Image
                    fill
                    unoptimized
                    alt={t("PLACEHOLDER_ALT")}
                    className="object-contain"
                    src={fallbackImage}
                  />
                </div>
                <span className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-b from-background/0 via-60% via-background/90 to-background/95" />
                <div className="absolute inset-x-0 bottom-3 flex flex-col gap-1.5 px-2.5">
                  <span className="h-2 w-3/4 rounded-full bg-white/30" />
                  <span className="h-2 w-1/2 rounded-full bg-white/15" />
                </div>
                <span
                  className="absolute inset-x-0 bottom-0 h-0.5"
                  style={{ background: `${color}bf` }}
                />
              </div>
            );
          })}
        </div>

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/75 px-6 py-8 text-center">
          {children}
        </div>
      </div>
    </section>
  );
}

function HiddenInventoryIcon({ children }: { children: ReactNode }) {
  return (
    <div className="grid h-12 w-12 place-items-center rounded-full border border-white/10 bg-overlay">
      {children}
    </div>
  );
}

/** The owner keeps the inventory hidden from everyone. */
export default function PrivateInventoryState({
  onBackToResults,
  onOpenLeaderboard,
}: {
  onBackToResults: () => void;
  onOpenLeaderboard: () => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.PRIVATE");

  return (
    <HiddenInventoryShell
      badge={t("BADGE")}
      heading={t("INVENTORY")}
      subheading={t("HIDDEN_BY_OWNER")}
    >
      <HiddenInventoryIcon>
        <ProhibitIcon className="h-6 w-6 text-white/70" />
      </HiddenInventoryIcon>
      <div className="max-w-md">
        <h3 className="text-lg font-bold text-white">{t("TITLE")}</h3>
        <p className="mt-1.5 text-sm text-white/45">{t("DESCRIPTION")}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          className={PROFILE_ACTION_CLASS}
          type="button"
          onClick={onBackToResults}
        >
          {t("SEARCH_ANOTHER")}
        </button>
        <button
          className={PROFILE_ACTION_CLASS}
          type="button"
          onClick={onOpenLeaderboard}
        >
          {t("OPEN_LEADERBOARD")}
        </button>
      </div>
      <p className="text-[11px] text-white/25">{t("FOOTNOTE")}</p>
    </HiddenInventoryShell>
  );
}

/** The owner shared the inventory behind a password. */
export function LockedInventoryState({
  error,
  isChecking,
  onUnlock,
}: {
  error: string | null;
  isChecking: boolean;
  onUnlock: (password: string) => void;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.LOCKED");
  const [password, setPassword] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password.trim()) return;
    onUnlock(password.trim());
  }

  return (
    <HiddenInventoryShell
      badge={t("BADGE")}
      heading={t("INVENTORY")}
      subheading={t("LOCKED_BY_OWNER")}
    >
      <HiddenInventoryIcon>
        <LockKeyIcon className="h-6 w-6 text-white/70" weight="duotone" />
      </HiddenInventoryIcon>
      <div className="max-w-md">
        <h3 className="text-lg font-bold text-white">{t("TITLE")}</h3>
        <p className="mt-1.5 text-sm text-white/45">{t("DESCRIPTION")}</p>
      </div>
      <form
        className="flex w-full max-w-md flex-wrap justify-center gap-2"
        onSubmit={submit}
      >
        <input
          aria-label={t("PASSWORD_PLACEHOLDER")}
          autoComplete="off"
          className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm text-white outline-none transition-colors placeholder:text-white/30 focus:border-white/25"
          placeholder={t("PASSWORD_PLACEHOLDER")}
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button
          className="h-11 shrink-0 rounded-xl bg-red-grad px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          disabled={isChecking}
          type="submit"
        >
          {t("UNLOCK")}
        </button>
      </form>
      {error ? <p className="-mt-2 text-xs text-accent">{error}</p> : null}
      <p className="text-[11px] text-white/25">{t("FOOTNOTE")}</p>
    </HiddenInventoryShell>
  );
}
