"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { CheckCircleIcon } from "@phosphor-icons/react";
import { useGiveawayTaskCompletions } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { useAuthStore } from "@web/src/stores/auth";
import { motion, useReducedMotion } from "motion/react";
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
  const reduce = useReducedMotion();
  const { data: completedTaskIds } = useGiveawayTaskCompletions(giveaway.id);

  const tasks = giveaway.tasks;
  const done = tasks.filter(({ id }) => completedTaskIds?.has(id)).length;
  const total = tasks.length;
  const entered = isAuthenticated && total > 0 && done === total;

  // Reveal tasks one at a time: every completed task plus the next one to do.
  const nextIndex = tasks.findIndex(({ id }) => !completedTaskIds?.has(id));
  const visibleTasks = nextIndex === -1 ? tasks : tasks.slice(0, nextIndex + 1);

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
        {visibleTasks.map((task) => (
          <motion.div
            key={task.id}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <GiveawayTaskItem
              giveawayId={giveaway.id}
              task={task}
              isActive={isActive}
              completed={completedTaskIds?.has(task.id) ?? false}
            />
          </motion.div>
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
