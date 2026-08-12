"use client";

import { Button } from "@heroui/react";
import { UserIcon, WarningIcon } from "@phosphor-icons/react";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { SiRoblox } from "react-icons/si";
import { EnterHint } from "./Hints";
import type { UserIdentity } from "./types";

export default function ConfirmIdentityStep({
  identity,
  onViewProfile,
}: {
  identity: UserIdentity;
  onViewProfile: () => void;
}) {
  const t = useTranslations("LOGIN_MODAL");

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-6"
      initial={{ opacity: 0, y: 10 }}
    >
      <p className="text-center text-sm text-white/80">
        {t("IS_THIS_YOUR_ACCOUNT")}
      </p>

      {identity.isImpersonator ? (
        <div className="flex items-start gap-2 rounded-lg border border-accent/40 bg-accent/10 p-3 text-sm text-accent">
          <WarningIcon className="mt-0.5 shrink-0" size={18} />
          <span>{t("IMPERSONATION_WARNING")}</span>
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-white/5 p-6">
        <RobloxAvatar
          alt={identity.displayName || identity.username}
          className="h-24 w-24 border-4 border-accent/20"
          fallback={
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-surface">
              <SiRoblox className="h-12 w-12 text-accent" />
            </div>
          }
          src={identity.avatarUrl}
        />

        <div className="flex flex-col items-center gap-1">
          <h3 className="text-lg font-bold text-white">
            {identity.displayName}
          </h3>
          <p className="text-sm text-white/60">@{identity.username}</p>
          {identity.userId ? (
            <p className="text-xs text-white/40">ID: {identity.userId}</p>
          ) : null}
        </div>

        <Button
          className="mt-2 h-10 rounded-[12px] border border-border bg-black/30 text-white/80 hover:bg-black/50"
          onPress={onViewProfile}
        >
          <span>{t("VIEW_ROBLOX_PROFILE")}</span>
          <UserIcon size={14} />
        </Button>
      </div>

      <p className="mt-2 text-center text-sm text-white/80">
        {t("CONFIRM_ACCOUNT_MESSAGE")}
      </p>

      <EnterHint label={t("PRESS_ENTER_TO_CONFIRM")} />
    </motion.div>
  );
}
