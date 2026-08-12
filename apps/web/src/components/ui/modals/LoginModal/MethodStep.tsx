"use client";

import { NotePencilIcon, UserPlusIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import MethodOption from "./MethodOption";

export default function MethodStep({
  isPassphrasePending,
  isFriendRequestPending,
  onChooseBio,
  onChooseFriendRequests,
}: {
  isPassphrasePending: boolean;
  isFriendRequestPending: boolean;
  onChooseBio: () => void;
  onChooseFriendRequests: () => void;
}) {
  const t = useTranslations("LOGIN_MODAL");

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-4"
      initial={{ opacity: 0, y: 10 }}
    >
      <p className="text-sm text-white/80">{t("METHOD_PROMPT")}</p>

      <div className="flex flex-col gap-2">
        <MethodOption
          detail={t("METHOD_BIO_DETAIL")}
          icon={NotePencilIcon}
          isPending={isPassphrasePending}
          onPress={onChooseBio}
          title={t("METHOD_BIO_TITLE")}
        />
        <MethodOption
          detail={t("METHOD_FRIEND_DETAIL")}
          icon={UserPlusIcon}
          isPending={isFriendRequestPending}
          onPress={onChooseFriendRequests}
          title={t("METHOD_FRIEND_TITLE")}
        />
      </div>
    </motion.div>
  );
}
