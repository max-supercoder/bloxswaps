"use client";

import { Button, cn, Spinner, Switch } from "@heroui/react";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { user } from "@web/src/lib/api/user";
import { useAuthStore } from "@web/src/stores/auth";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
} as const;

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", duration: 0.5 },
  },
} as const;

export default function SettingsTab() {
  const t = useTranslations("PROFILE.SETTINGS");
  const { user: authUser } = useAuthStore();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);

  const { data: settings, isLoading } = useQuery({
    queryKey: ["account", "profile", "public"],
    queryFn: user.getPublicProfileSetting,
  });

  const mutation = useMutation({
    mutationFn: (enabled: boolean) => user.updatePublicProfile(enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["account", "profile", "public"],
      });
    },
  });

  const shareUrl =
    typeof window !== "undefined" && authUser?.robloxUsername
      ? `${window.location.origin}/users/${authUser.robloxUsername}`
      : "";

  const handleCopy = useCallback(() => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [shareUrl]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  const isPublic = settings?.publicProfile ?? false;

  return (
    <motion.div
      animate="show"
      className="flex flex-col gap-4 will-change-[opacity]"
      initial="hidden"
      variants={containerVariants}
    >
      <motion.div className="will-change-transform" variants={cardVariants}>
        <div className="rounded-xl bg-white/[0.02] p-5">
          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-foreground/40">
                {t("PUBLIC_PROFILE")}
              </p>
              <p className="mt-1 text-sm text-foreground/70">
                {t("PUBLIC_PROFILE_DESCRIPTION")}
              </p>
            </div>
            <Switch
              className="items-center"
              isDisabled={mutation.isPending}
              isSelected={isPublic}
              size="lg"
              onChange={(value) => mutation.mutate(value)}
            >
              {({ isSelected }) => (
                <Switch.Control
                  className={cn(
                    "border border-white/10 bg-white/[0.03] transition-colors",
                    isSelected && "border-accent bg-accent",
                  )}
                >
                  <Switch.Thumb className="bg-foreground shadow-sm" />
                </Switch.Control>
              )}
            </Switch>
          </div>

          <AnimatePresence initial={false}>
            {isPublic && shareUrl ? (
              <motion.div
                animate={{ height: "auto", opacity: 1 }}
                className="overflow-hidden"
                exit={{ height: 0, opacity: 0 }}
                initial={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.04] pt-4">
                  <div className="min-w-0 flex-1 truncate rounded-lg border border-white/[0.06] bg-dark/60 px-3 py-2 font-mono text-xs text-foreground/70">
                    {shareUrl}
                  </div>
                  <Button
                    aria-label={copied ? t("LINK_COPIED") : t("COPY_LINK")}
                    className={cn(
                      "h-9 gap-1.5 rounded-lg bg-transparent px-3 text-xs text-foreground/60 transition-colors hover:bg-white/[0.04] hover:text-foreground",
                      copied && "text-success hover:text-success",
                    )}
                    size="sm"
                    variant="ghost"
                    onPress={handleCopy}
                  >
                    {copied ? (
                      <CheckIcon size={14} weight="bold" />
                    ) : (
                      <CopyIcon size={14} />
                    )}
                    {copied ? t("LINK_COPIED") : t("COPY_LINK")}
                  </Button>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}
