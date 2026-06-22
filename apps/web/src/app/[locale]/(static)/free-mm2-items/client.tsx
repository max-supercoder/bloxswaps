"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { GiftIcon } from "@phosphor-icons/react";
import { useGiveawayFeed } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { GiveawayCard } from "./_components/GiveawayCard";
import { GiveawayDetail } from "./_components/GiveawayDetail";
import { isEnded } from "./_components/giveaway-utils";
import { HowItWorks } from "./_components/HowItWorks";
import { RecentWinners } from "./_components/RecentWinners";

function GiveawayHero() {
  const t = useTranslations("GIVEAWAY.HERO");
  return (
    <div className="mb-10">
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
        {t("TITLE")}
      </h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted sm:text-base">
        {t("SUBTITLE")}
      </p>
    </div>
  );
}

function GiveawayEmpty() {
  const t = useTranslations("GIVEAWAY.EMPTY");
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <GiftIcon className="size-10 text-muted/50" weight="duotone" />
      <h2 className="mt-4 text-lg font-semibold text-white">{t("TITLE")}</h2>
      <p className="mt-1 text-sm text-muted">{t("DESCRIPTION")}</p>
    </div>
  );
}

function GiveawaySkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-80 w-[280px] shrink-0 animate-pulse rounded-2xl border border-border bg-surface"
        />
      ))}
    </div>
  );
}

function GiveawayError() {
  const t = useTranslations("GIVEAWAY.ERROR");
  return (
    <div className="py-20 text-center">
      <h2 className="text-lg font-semibold text-white">{t("TITLE")}</h2>
      <p className="mt-1 text-sm text-muted">{t("DESCRIPTION")}</p>
    </div>
  );
}

export default function GiveawayPageClient({
  initialGiveaways,
}: {
  initialGiveaways?: GiveawayResponseDto[];
}) {
  const locale = useLocale();
  const {
    data: giveaways,
    isLoading,
    isError,
  } = useGiveawayFeed(locale, initialGiveaways);
  const [selectedId, setSelectedId] = useState<
    GiveawayResponseDto["id"] | null
  >(null);

  const list = giveaways ?? [];
  // Surface live and upcoming giveaways; ended ones live in Recent winners.
  const active = list.filter((giveaway) => !isEnded(giveaway));
  const selected = list.find((giveaway) => giveaway.id === selectedId) ?? null;

  return (
    <main className="bg-primary relative min-h-screen pb-20">
      <div className="bg-custom-radial absolute inset-0 z-0 opacity-50" />
      <div className="from-primary absolute right-0 bottom-0 left-0 z-0 h-1/2 bg-linear-to-t to-transparent" />

      <div className="container relative z-10 mx-auto max-w-6xl px-4 pt-10">
        <GiveawayHero />

        {isLoading ? (
          <GiveawaySkeleton />
        ) : isError ? (
          <GiveawayError />
        ) : (
          <div className="space-y-14">
            {active.length > 0 ? (
              <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2">
                {active.map((giveaway) => (
                  <GiveawayCard
                    key={giveaway.id}
                    giveaway={giveaway}
                    onSelect={setSelectedId}
                  />
                ))}
              </div>
            ) : (
              <GiveawayEmpty />
            )}

            <RecentWinners />

            <HowItWorks />

            <GiveawayDetail
              giveaway={selected}
              isOpen={selectedId !== null}
              onOpenChange={(open) => {
                if (!open) setSelectedId(null);
              }}
            />
          </div>
        )}
      </div>
    </main>
  );
}
