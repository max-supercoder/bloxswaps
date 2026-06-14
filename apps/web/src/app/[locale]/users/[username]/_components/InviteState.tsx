"use client";

import { Button, cn } from "@heroui/react";
import { CheckIcon, CopyIcon, UserPlusIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@web/src/i18n/navigation";
import { affiliate } from "@web/src/lib/api/affiliate";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import RadialGlow from "../../../_components/common/RadialGlow";

export default function InviteState({
  displayName,
  username,
  avatarUrl,
}: {
  displayName: string;
  username: string;
  avatarUrl?: string;
}) {
  const t = useTranslations("PUBLIC_PROFILE.INVITE");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const [copied, setCopied] = useState(false);

  const {
    data: owned,
    isLoading: isLoadingCode,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["affiliate", "ownedCode"],
    queryFn: affiliate.getOwnedCode,
    enabled: isAuthenticated,
    retry: false,
    staleTime: 60_000,
  });

  const affiliateLink =
    typeof window !== "undefined" && owned?.code
      ? `${window.location.origin}/trade-mm2?ref=${owned.code}`
      : "";

  const handleCopy = () => {
    if (!affiliateLink) return;
    navigator.clipboard.writeText(affiliateLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const name = displayName || username;

  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden px-4">
      <RadialGlow className="absolute top-1/3 left-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 opacity-10" />

      <motion.div
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="relative w-full max-w-md"
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        transition={{ duration: 0.6, type: "spring" }}
      >
        <div className="flex flex-col items-center gap-6 rounded-2xl border border-white/6 bg-linear-to-b from-white/4 to-accent/2 p-10 text-center">
          {avatarUrl ? (
            <Image
              alt={name}
              className="h-20 w-20 rounded-2xl border-2 border-white/10"
              height={80}
              src={avatarUrl}
              width={80}
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              <UserPlusIcon className="h-8 w-8 text-accent" weight="duotone" />
            </div>
          )}

          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-white">
              {t("TITLE", { name })}
            </h2>
            <p className="mx-auto max-w-xs text-sm leading-relaxed text-foreground/50">
              {t("DESCRIPTION")}
            </p>
          </div>

          {!isAuthenticated && (
            <Button
              className="gap-1.5 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
              onPress={openLoginModal}
            >
              {t("LOGIN_CTA")}
            </Button>
          )}

          {isAuthenticated && isLoadingCode && (
            <div className="h-9 w-full animate-pulse rounded-lg bg-white/4" />
          )}

          {isAuthenticated && affiliateLink && (
            <div className="flex w-full items-center gap-2">
              <div className="min-w-0 flex-1 truncate rounded-lg border border-white/[0.06] bg-dark/60 px-3 py-2 text-left font-mono text-xs text-foreground/70">
                {affiliateLink}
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
          )}

          {isAuthenticated && !isLoadingCode && !affiliateLink && isError && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs text-foreground/40">{t("LINK_ERROR")}</p>
              <Button
                className="gap-1.5 rounded-lg bg-white/4 px-4 text-xs font-semibold text-foreground/80 transition-colors hover:bg-white/7"
                size="sm"
                onPress={() => refetch()}
              >
                {t("RETRY")}
              </Button>
            </div>
          )}

          {isAuthenticated && !isLoadingCode && !affiliateLink && !isError && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs text-foreground/40">{t("NO_CODE")}</p>
              <Link
                href={{ pathname: "/profile", query: { tab: "affiliate" } }}
              >
                <Button className="gap-1.5 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent/90">
                  {t("CREATE_CTA")}
                </Button>
              </Link>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
