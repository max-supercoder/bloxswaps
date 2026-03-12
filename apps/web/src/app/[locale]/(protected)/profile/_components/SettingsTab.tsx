"use client";

import { Button, Spinner, Switch } from "@heroui/react";
import { cn } from "@heroui/theme";
import { CheckIcon, CopyIcon, EyeIcon, LinkIcon } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { user } from "@web/src/lib/api/user";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", duration: 0.5 },
  },
};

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
      {/* Public Profile Toggle */}
      <motion.div className="will-change-transform" variants={cardVariants}>
        <div
          className={cn(
            "relative p-6 rounded-xl",
            "bg-linear-to-b from-white/[0.05] to-accent/[0.03]",
            "before:content-[''] before:absolute before:inset-0 before:bg-linear-to-b before:from-white/[0.05] before:to-[#06080D]/5 before:rounded-xl before:-z-10",
            "after:content-[''] after:w-full after:scale-50 after:h-0.5 after:absolute after:bottom-0 after:translate-y-px after:bg-accent after:-z-15 after:rounded-full",
            "border border-white/[0.06]",
          )}
        >
          <div className="flex items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-linear-to-b from-white/10 to-white/[0.02] border border-white/10">
                <EyeIcon className="h-5 w-5 text-accent" weight="duotone" />
              </div>
              <div>
                <h3 className="text-white font-semibold">
                  {t("PUBLIC_PROFILE")}
                </h3>
                <p className="text-[#CEDDFF]/40 text-sm mt-0.5">
                  {t("PUBLIC_PROFILE_DESCRIPTION")}
                </p>
              </div>
            </div>
            <Switch
              classNames={{
                wrapper: cn(
                  "bg-[#1A1A2E] border-2 border-white/10",
                  "group-data-[selected=true]:bg-accent group-data-[selected=true]:border-accent/50",
                ),
                thumb: cn(
                  "bg-white/60 shadow-md",
                  "group-data-[selected=true]:bg-white",
                ),
              }}
              isDisabled={mutation.isPending}
              isSelected={isPublic}
              size="lg"
              onValueChange={(value) => mutation.mutate(value)}
            />
          </div>
        </div>
      </motion.div>

      {/* Share Link */}
      {isPublic && shareUrl && (
        <motion.div className="will-change-transform" variants={cardVariants}>
          <div
            className={cn(
              "relative p-6 rounded-xl",
              "bg-linear-to-b from-white/[0.04] to-transparent",
              "border border-white/[0.06]",
            )}
          >
            <div className="flex items-center gap-2 mb-3">
              <LinkIcon className="h-4 w-4 text-accent" weight="duotone" />
              <p className="text-[#CEDDFF]/50 text-xs font-semibold uppercase tracking-wider">
                {t("SHARE_LINK")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-[#0A0A0B] border border-white/[0.06] rounded-lg px-4 py-2.5 font-mono text-sm text-white/70 truncate">
                {shareUrl}
              </div>
              <Button
                className={cn(
                  "min-w-[110px] font-medium",
                  copied
                    ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"
                    : "bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20",
                )}
                size="sm"
                startContent={
                  copied ? (
                    <CheckIcon size={14} weight="bold" />
                  ) : (
                    <CopyIcon size={14} />
                  )
                }
                variant="flat"
                onPress={handleCopy}
              >
                {copied ? t("LINK_COPIED") : t("COPY_LINK")}
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
