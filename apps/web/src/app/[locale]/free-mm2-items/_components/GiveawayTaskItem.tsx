"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { Button, toast } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  CheckCircleIcon,
  CircleNotchIcon,
  TicketIcon,
} from "@phosphor-icons/react";
import { useCompleteGiveawayTask } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { useAuthStore } from "@web/src/stores/auth";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { GIVEAWAY_TASK_META } from "./giveaway-task-meta";
import { GIVEAWAY_TASK_VERIFY_MS } from "./giveaway-utils";

type GiveawayTask = GiveawayResponseDto["tasks"][number];

export function GiveawayTaskItem({
  giveawayId,
  task,
  isActive,
  completed,
}: {
  giveawayId: GiveawayResponseDto["id"];
  task: GiveawayTask;
  isActive: boolean;
  completed: boolean;
}) {
  const t = useTranslations("GIVEAWAY");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const completeTask = useCompleteGiveawayTask();
  const [verifying, setVerifying] = useState(false);
  const timerRef = useRef<number | null>(null);

  const { Icon, color } = GIVEAWAY_TASK_META[task.type];
  const processing = verifying || completeTask.isPending;

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  // Opening the task starts a masked verification window, then the task auto-claims.
  const handleAction = () => {
    if (!isAuthenticated) {
      openLoginModal();
      return;
    }
    if (processing) return;

    window.open(task.url, "_blank", "noopener,noreferrer");
    setVerifying(true);
    timerRef.current = window.setTimeout(() => {
      completeTask.mutate(
        { giveawayId, giveawayTaskId: task.id },
        {
          onSuccess: () =>
            toast.success(t("TOASTS.CLAIM_SUCCESS.TITLE"), {
              description: t("TOASTS.CLAIM_SUCCESS.DESCRIPTION"),
            }),
          onError: (error: unknown) => {
            setVerifying(false);
            toast.danger(t("TOASTS.CLAIM_ERROR.TITLE"), {
              description:
                error instanceof Error
                  ? error.message
                  : t("TOASTS.CLAIM_ERROR.DESCRIPTION"),
            });
          },
        },
      );
    }, GIVEAWAY_TASK_VERIFY_MS);
  };

  return (
    <div className="flex items-center gap-3 py-3">
      <Icon className="size-5 shrink-0" style={{ color }} weight="fill" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-sm font-medium text-white">
          {task.description}
        </p>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
          <TicketIcon className="size-3.5 shrink-0" weight="fill" />
          {t("TASK.ENTRIES", { count: task.entries })}
        </span>
      </div>

      {completed ? (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-success">
          <CheckCircleIcon size={18} weight="fill" />
          {t("TASK.COMPLETED")}
        </span>
      ) : (
        <Button
          className="h-8 shrink-0 rounded-md px-3 text-sm font-medium"
          isDisabled={!isActive || processing}
          variant="secondary"
          onPress={handleAction}
        >
          {processing ? (
            <span className="inline-flex items-center gap-1.5">
              <CircleNotchIcon size={16} className="animate-spin" />
              {t("TASK.VERIFYING")}
            </span>
          ) : !isAuthenticated ? (
            t("TASK.LOGIN_REQUIRED")
          ) : (
            <span className="inline-flex items-center gap-1.5">
              {t("TASK.COMPLETE")}
              <ArrowSquareOutIcon size={15} weight="bold" />
            </span>
          )}
        </Button>
      )}
    </div>
  );
}
