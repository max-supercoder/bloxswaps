"use client";

import { cn } from "@heroui/react";
import { CrownIcon, TicketIcon, TrophyIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

const STEPS = [
  { key: "STEP_1", Icon: TrophyIcon, color: "text-warning" },
  { key: "STEP_2", Icon: TicketIcon, color: "text-accent" },
  { key: "STEP_3", Icon: CrownIcon, color: "text-warning" },
] as const;

export function HowItWorks() {
  const t = useTranslations("GIVEAWAY.HOW_IT_WORKS");

  return (
    <section className="mt-14">
      <h2 className="mb-5 text-center text-lg font-bold tracking-tight text-white">
        {t("TITLE")}
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {STEPS.map(({ key, Icon, color }, index) => (
          <div
            key={key}
            className="rounded-xl border border-border bg-surface p-5"
          >
            <div className="mb-3 flex items-center gap-2">
              <div className="grid size-9 place-items-center rounded-lg bg-background/60">
                <Icon className={cn("size-5", color)} weight="fill" />
              </div>
              <span className="text-xs font-bold text-muted">
                {t("STEP", { number: String(index + 1) })}
              </span>
            </div>
            <h3 className="font-bold text-white">{t(`${key}.TITLE`)}</h3>
            <p className="mt-1 text-sm text-muted">{t(`${key}.DESCRIPTION`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
