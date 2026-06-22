"use client";

import { CrownIcon, TicketIcon, TrophyIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

const STEPS = [
  { key: "STEP_1", Icon: TrophyIcon },
  { key: "STEP_2", Icon: TicketIcon },
  { key: "STEP_3", Icon: CrownIcon },
] as const;

export function HowItWorks() {
  const t = useTranslations("GIVEAWAY.HOW_IT_WORKS");

  return (
    <section className="mt-14">
      <h2 className="mb-5 text-center text-lg font-bold tracking-tight text-white">
        {t("TITLE")}
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {STEPS.map(({ key, Icon }, index) => (
          <div
            key={key}
            className="relative overflow-hidden rounded-2xl border border-border/60 bg-surface/40 p-6"
          >
            <Icon
              aria-hidden
              className="pointer-events-none absolute -right-4 -bottom-6 size-36 text-white/[0.05]"
              weight="fill"
            />
            <div className="relative">
              <span className="text-2xl font-bold tabular-nums text-white/20">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-3 font-bold text-white">{t(`${key}.TITLE`)}</h3>
              <p className="mt-1 text-sm text-muted">
                {t(`${key}.DESCRIPTION`)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
