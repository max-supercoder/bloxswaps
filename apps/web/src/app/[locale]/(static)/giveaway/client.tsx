"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { GiftIcon } from "@phosphor-icons/react";
import { GiveawayCard } from "@web/src/components/giveaway/GiveawayCard";
import { GiveawayDetail } from "@web/src/components/giveaway/GiveawayDetail";
import { useActiveGiveaways } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

function GiveawayHero() {
  const t = useTranslations("GIVEAWAY.HERO");
  return (
    <div className="mb-8">
      <h1 className="text-3xl font-bold text-white sm:text-4xl">
        {t("TITLE")}
      </h1>
      <p className="mt-1.5 text-sm text-white/50 sm:text-base">
        {t("SUBTITLE")}
      </p>
    </div>
  );
}

function GiveawayEmpty() {
  const t = useTranslations("GIVEAWAY.EMPTY");
  return (
    <div className="flex flex-col items-center rounded-md border border-white/10 bg-overlay px-6 py-16 text-center">
      <GiftIcon size={40} weight="duotone" className="text-white/30" />
      <h2 className="mt-4 text-lg font-semibold text-white">{t("TITLE")}</h2>
      <p className="mt-1 text-sm text-white/50">{t("DESCRIPTION")}</p>
    </div>
  );
}

function GiveawaySkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="h-64 animate-pulse rounded-md border border-white/10 bg-overlay"
        />
      ))}
    </div>
  );
}

function GiveawayError() {
  const t = useTranslations("GIVEAWAY.ERROR");
  return (
    <div className="mx-auto max-w-md rounded-md border border-red-500/20 bg-red-500/[0.04] px-6 py-12 text-center">
      <h2 className="text-lg font-semibold text-white">{t("TITLE")}</h2>
      <p className="mt-1 text-sm text-white/50">{t("DESCRIPTION")}</p>
    </div>
  );
}

export default function GiveawayPageClient({
  initialGiveaways,
}: {
  initialGiveaways?: GiveawayResponseDto[];
}) {
  const {
    data: giveaways,
    isLoading,
    isError,
  } = useActiveGiveaways(initialGiveaways);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const selected = giveaways?.find((g) => g.id === selectedId) ?? null;

  return (
    <main className="bg-primary relative min-h-screen pb-20">
      <div className="bg-custom-radial absolute inset-0 z-0 opacity-50" />
      <div className="from-primary absolute bottom-0 left-0 right-0 z-0 h-1/2 bg-linear-to-t to-transparent" />

      <div className="container relative z-10 mx-auto max-w-6xl px-4 pt-10">
        {isLoading ? (
          <>
            <GiveawayHero />
            <GiveawaySkeleton />
          </>
        ) : isError ? (
          <>
            <GiveawayHero />
            <GiveawayError />
          </>
        ) : !giveaways || giveaways.length === 0 ? (
          <>
            <GiveawayHero />
            <GiveawayEmpty />
          </>
        ) : (
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.div
                key="detail"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <GiveawayDetail
                  giveaway={selected}
                  onBack={() => setSelectedId(null)}
                />
              </motion.div>
            ) : (
              <motion.div
                key="grid"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <GiveawayHero />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {giveaways.map((giveaway, index) => (
                    <div
                      key={giveaway.id}
                      className="animate-slide-fade-in"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <GiveawayCard
                        giveaway={giveaway}
                        onSelect={() => setSelectedId(giveaway.id)}
                      />
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    </main>
  );
}
