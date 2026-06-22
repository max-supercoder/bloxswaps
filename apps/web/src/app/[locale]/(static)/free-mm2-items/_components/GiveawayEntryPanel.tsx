"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { CheckCircleIcon } from "@phosphor-icons/react";
import { useAuthStore } from "@web/src/stores/auth";
import { useTranslations } from "next-intl";
import { GiveawayTaskItem } from "./GiveawayTaskItem";

export function GiveawayEntryPanel({
  giveaway,
  isActive,
}: {
  giveaway: GiveawayResponseDto;
  isActive: boolean;
}) {
  const t = useTranslations("GIVEAWAY.ENTRY");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const tasks = giveaway.tasks;
  const done = tasks.filter((task) => task.completed).length;
  const total = tasks.length;
  const entered = isAuthenticated && total > 0 && done === total;

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-bold text-white">{t("TITLE")}</h3>
        {isAuthenticated ? (
          <span className="text-xs font-semibold tabular-nums text-muted">
            {t("PROGRESS", { done, total })}
          </span>
        ) : null}
      </div>

      <div className="divide-y divide-separator">
        {tasks.map((task) => (
          <GiveawayTaskItem key={task.id} task={task} isActive={isActive} />
        ))}
      </div>

      {entered ? (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2.5 text-sm font-semibold text-success">
          <CheckCircleIcon className="size-[18px] shrink-0" weight="fill" />
          {t("ENTERED")}
        </div>
      ) : null}
    </div>
  );
}
