"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { Button, cn, toast } from "@heroui/react";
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
    <div
      className={cn(
        "flex items-center gap-3 rounded-md border border-white/10 bg-white/[0.02] p-3 transition-colors",
        completed && "border-emerald-500/20 bg-emerald-500/[0.04]",
      )}
    >
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/5"
        style={{ color }}
      >
        <Icon size={20} weight="fill" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">
          {task.description}
        </p>
        <p className="text-xs font-semibold text-accent">
          {t("TASK.ENTRIES", { count: task.entries })}
        </p>
      </div>

      {completed ? (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-400">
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
