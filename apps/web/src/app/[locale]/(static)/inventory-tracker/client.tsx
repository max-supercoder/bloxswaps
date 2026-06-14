"use client";

import type { LeaderboardEntryResponseDto } from "@bloxswaps/dto";
import { Button } from "@heroui/react";
import { PackageIcon, SignInIcon } from "@phosphor-icons/react";
import RadialGlow from "@web/src/app/[locale]/_components/common/RadialGlow";
import { useAuthStore } from "@web/src/stores/auth";
import { useTranslations } from "next-intl";
import Leaderboard from "./_components/Leaderboard";
import LookupBar from "./_components/LookupBar";
import YourInventory from "./_components/YourInventory";

function LoggedOutCard() {
  const t = useTranslations("INVENTORY_TRACKER.MINE");
  const openLoginModal = useAuthStore((s) => s.openLoginModal);

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-white/6 bg-white/[0.02] px-6 py-12 text-center">
      <PackageIcon className="h-10 w-10 text-accent" weight="duotone" />
      <div>
        <h2 className="text-lg font-semibold text-white">
          {t("LOGGED_OUT_TITLE")}
        </h2>
        <p className="mt-1 text-sm text-foreground/50">
          {t("LOGGED_OUT_DESCRIPTION")}
        </p>
      </div>
      <Button
        className="gap-1.5 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
        onPress={openLoginModal}
      >
        <SignInIcon size={16} weight="bold" />
        {t("LOGGED_OUT_CTA")}
      </Button>
    </div>
  );
}

export default function InventoryTrackerClient({
  initialLeaderboard,
}: {
  initialLeaderboard?: LeaderboardEntryResponseDto[];
}) {
  const t = useTranslations("INVENTORY_TRACKER");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <div className="relative mx-auto mt-10 min-h-screen w-full overflow-visible px-3 py-8 sm:px-6">
      <RadialGlow className="absolute -top-20 -left-20 h-80 w-80 opacity-15" />
      <RadialGlow className="absolute top-1/3 -right-32 h-96 w-96 opacity-10" />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-10">
        <div className="flex flex-col gap-4 animate-slide-fade-in">
          <div>
            <h1 className="text-3xl font-bold text-white">{t("TITLE")}</h1>
            <p className="mt-1 text-foreground/50">{t("SUBTITLE")}</p>
          </div>
          <LookupBar />
        </div>

        <div className="animate-slide-fade-in [animation-delay:100ms]">
          {isAuthenticated ? <YourInventory /> : <LoggedOutCard />}
        </div>

        <div className="animate-slide-fade-in [animation-delay:200ms]">
          <Leaderboard initialEntries={initialLeaderboard} />
        </div>
      </div>
    </div>
  );
}
