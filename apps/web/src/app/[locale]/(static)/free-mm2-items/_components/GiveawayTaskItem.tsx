"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { Button, toast } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  CheckCircleIcon,
  CircleNotchIcon,
} from "@phosphor-icons/react";
import { useCompleteGiveawayTask } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { useAuthStore } from "@web/src/stores/auth";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { GIVEAWAY_TASK_META } from "./giveaway-task-meta";

type GiveawayTask = GiveawayResponseDto["tasks"][number];

interface Props {
  task: GiveawayTask;
  isActive: boolean;
}

export function GiveawayTaskItem({ task, isActive }: Props) {
  const t = useTranslations("GIVEAWAY");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const completeTask = useCompleteGiveawayTask();
  const [hasVisited, setHasVisited] = useState(false);

  const { Icon, color } = GIVEAWAY_TASK_META[task.type];
  const completed = task.completed ?? false;

  const handleClaim = () => {
    completeTask.mutate(task.id, {
      onSuccess: () => {
        toast.success(t("TOASTS.CLAIM_SUCCESS.TITLE"), {
          description: t("TOASTS.CLAIM_SUCCESS.DESCRIPTION"),
        });
      },
      onError: (error: unknown) => {
        toast.danger(t("TOASTS.CLAIM_ERROR.TITLE"), {
          description:
            error instanceof Error
              ? error.message
              : t("TOASTS.CLAIM_ERROR.DESCRIPTION"),
        });
      },
    });
  };

  const handleAction = () => {
    if (!isAuthenticated) {
      openLoginModal();
      return;
    }
    if (!hasVisited) {
      window.open(task.url, "_blank", "noopener,noreferrer");
      setHasVisited(true);
      return;
    }
    handleClaim();
  };

  return (
    <div className="flex items-center gap-3 py-3">
      <div
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-background/60"
        style={{ color }}
      >
        <Icon size={20} weight="fill" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">
          {task.description}
        </p>
        <p className="text-xs font-bold text-accent">
          {t("TASK.ENTRIES", { count: task.entries })}
        </p>
      </div>

      {completed ? (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
          <CheckCircleIcon size={18} weight="fill" />
          {t("TASK.COMPLETED")}
        </span>
      ) : (
        <Button
          className="h-8 shrink-0 rounded-md px-3 text-sm font-medium"
          isDisabled={!isActive || completeTask.isPending}
          variant={hasVisited && isAuthenticated ? "primary" : "secondary"}
          onPress={handleAction}
        >
          {completeTask.isPending ? (
            <span className="inline-flex items-center gap-1.5">
              <CircleNotchIcon size={16} className="animate-spin" />
              {t("TASK.CLAIMING")}
            </span>
          ) : !isAuthenticated ? (
            t("TASK.LOGIN_REQUIRED")
          ) : hasVisited ? (
            t("TASK.CLAIM")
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
