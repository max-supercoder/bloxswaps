"use client";

import { Button, Card, cn, Spinner, Switch } from "@heroui/react";
import { CheckIcon, CopyIcon, EyeIcon, LinkIcon } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { user } from "@web/src/lib/api/user";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "motion/react";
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
      {/* Public Profile Toggle */}
      <motion.div className="will-change-transform" variants={cardVariants}>
        <Card className="p-5 bg-surface-secondary/40 rounded-xl border-t border-white/5 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-accent/10 border border-accent/20 shrink-0">
                <EyeIcon className="h-4 w-4 text-accent" weight="duotone" />
              </div>
              <div>
                <h3 className="text-foreground font-medium">
                  {t("PUBLIC_PROFILE")}
                </h3>
                <p className="text-foreground/60 text-sm mt-0.5">
                  {t("PUBLIC_PROFILE_DESCRIPTION")}
                </p>
              </div>
            </div>
            <Switch
              className={cn("items-center")}
              isDisabled={mutation.isPending}
              isSelected={isPublic}
              size="lg"
              onChange={(value) => mutation.mutate(value)}
            >
              {({ isSelected }) => (
                <Switch.Control
                  className={cn(
                    "border-2 border-white/10 bg-white/5 transition-colors",
                    isSelected && "border-accent/50 bg-accent",
                  )}
                >
                  <Switch.Thumb className="bg-foreground shadow-md" />
                </Switch.Control>
              )}
            </Switch>
          </div>
        </Card>
      </motion.div>

      {/* Share Link */}
      {isPublic && shareUrl && (
        <motion.div className="will-change-transform" variants={cardVariants}>
          <Card className="p-5 bg-surface-secondary/40 rounded-xl border-t border-white/5 backdrop-blur-sm">
            <div className="flex items-center gap-2 mb-3">
              <LinkIcon className="h-4 w-4 text-accent" weight="duotone" />
              <p className="text-foreground/60 text-xs font-medium">
                {t("SHARE_LINK")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-white/5 border border-white/6 rounded-lg px-4 py-2.5 font-mono text-sm text-foreground/70 truncate">
                {shareUrl}
              </div>
              <Button
                className={cn(
                  "min-w-[110px] font-medium",
                  copied
                    ? "bg-success/15 border border-success/30 text-success"
                    : "bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20",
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
          </Card>
        </motion.div>
      )}
    </motion.div>
  );
}
