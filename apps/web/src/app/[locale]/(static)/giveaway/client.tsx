"use client";

import { ConfettiIcon, GiftIcon } from "@phosphor-icons/react";
import { GiveawayCard } from "@web/src/components/giveaway/GiveawayCard";
import { useActiveGiveaways } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";

function GiveawayHero() {
  const t = useTranslations("GIVEAWAY.HERO");
  return (
    <section className="relative z-10 mx-auto max-w-2xl px-4 pb-10 pt-16 text-center">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/20 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
        <ConfettiIcon size={14} weight="fill" />
        {t("BADGE")}
      </span>
      <h1 className="mt-4 text-4xl font-bold text-white sm:text-5xl">
        {t("TITLE")}
      </h1>
      <p className="mt-3 text-base text-white/60">{t("SUBTITLE")}</p>
    </section>
  );
}

function GiveawayEmpty() {
  const t = useTranslations("GIVEAWAY.EMPTY");
  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-white/8 bg-overlay px-6 py-12 text-center">
      <GiftIcon size={40} weight="duotone" className="text-white/30" />
      <h2 className="mt-4 text-lg font-semibold text-white">{t("TITLE")}</h2>
      <p className="mt-1 text-sm text-white/50">{t("DESCRIPTION")}</p>
    </div>
  );
}

function GiveawaySkeleton() {
  return (
    <div className="space-y-6">
      {[0, 1].map((i) => (
        <div
          key={i}
          className="h-72 animate-pulse rounded-2xl border border-white/8 bg-overlay"
        />
      ))}
    </div>
  );
}

function GiveawayError() {
  const t = useTranslations("GIVEAWAY.ERROR");
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-red-500/20 bg-red-500/[0.04] px-6 py-12 text-center">
      <h2 className="text-lg font-semibold text-white">{t("TITLE")}</h2>
      <p className="mt-1 text-sm text-white/50">{t("DESCRIPTION")}</p>
    </div>
  );
}

export default function GiveawayPageClient() {
  const { data: giveaways, isLoading, isError } = useActiveGiveaways();

  return (
    <main className="bg-primary relative min-h-screen pb-20">
      <div className="bg-custom-radial absolute inset-0 z-0 opacity-50" />
      <div className="from-primary absolute bottom-0 left-0 right-0 z-0 h-1/2 bg-linear-to-t to-transparent" />

      <GiveawayHero />

      <div className="container relative z-10 mx-auto max-w-4xl px-4">
        {isLoading ? (
          <GiveawaySkeleton />
        ) : isError ? (
          <GiveawayError />
        ) : !giveaways || giveaways.length === 0 ? (
          <GiveawayEmpty />
        ) : (
          <div className="space-y-6">
            {giveaways.map((giveaway, index) => (
              <motion.div
                key={giveaway.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.08 }}
              >
                <GiveawayCard giveaway={giveaway} />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
