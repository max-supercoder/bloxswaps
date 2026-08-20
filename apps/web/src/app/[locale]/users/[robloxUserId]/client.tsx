"use client";

import type { User } from "@bloxswaps/database";
import { Spinner } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  ArrowsLeftRightIcon,
  PackageIcon,
  ShieldSlashIcon,
  TrendUpIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import InventoryGrid from "@web/src/components/profile/InventoryGrid";
import StatCard from "@web/src/components/profile/StatCard";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { user } from "@web/src/lib/api/user";
import { fetchRobloxAvatar, fetchRobloxIdentity } from "@web/src/utils/roblox";
import { isAxiosError } from "axios";
import { Decimal } from "decimal.js";
import { motion } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import RadialGlow from "../../_components/common/RadialGlow";
import ErrorState from "./_components/ErrorState";
import InviteState from "./_components/InviteState";

const pageVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.05 },
  },
} as const;

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", duration: 0.5 },
  },
} as const;

const ICON_SIZE = 40;
const ICON_CLASSNAME = "text-accent min-w-[40px]";

export default function PublicProfileClient({
  robloxUserId,
}: {
  robloxUserId: User["robloxUserId"];
}) {
  const t = useTranslations("PUBLIC_PROFILE");

  const {
    data: profile,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["public-profile", robloxUserId],
    queryFn: () => user.getPublicProfile(robloxUserId),
    retry: false,
  });

  const is403 = isAxiosError(error) && error.response?.status === 403;
  const is404 = isAxiosError(error) && error.response?.status === 404;

  // No BloxSwaps account (404): resolve the Roblox user via the existing
  // /api/roblox/identity proxy so we can show the invite empty-state.
  const { data: identity, isLoading: identityLoading } = useQuery({
    queryKey: ["roblox-identity", robloxUserId],
    queryFn: () => fetchRobloxIdentity(robloxUserId),
    enabled: is404,
    retry: false,
    staleTime: 3600_000,
  });

  const { data: avatarUrl } = useQuery({
    queryKey: ["roblox-avatar", profile?.robloxUserId],
    queryFn: () => fetchRobloxAvatar(String(profile?.robloxUserId)),
    enabled: !!profile?.robloxUserId,
    staleTime: 3600_000,
  });

  const inventory = useMemo(
    () => profile?.inventory ?? [],
    [profile?.inventory],
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  if (is403) {
    return (
      <ErrorState
        accentColor="accent"
        description={t("PRIVATE_DESCRIPTION")}
        icon={
          <ShieldSlashIcon className="h-7 w-7 text-accent" weight="duotone" />
        }
        title={t("PRIVATE_TITLE")}
      />
    );
  }

  if (is404) {
    if (identityLoading) {
      return (
        <div className="flex items-center justify-center min-h-dvh">
          <Spinner color="danger" size="lg" />
        </div>
      );
    }
    if (identity?.userId) {
      return (
        <InviteState
          avatarUrl={identity.avatarUrl}
          displayName={identity.displayName}
          username={identity.username}
        />
      );
    }
  }

  if (!profile) {
    return (
      <ErrorState
        accentColor="gray"
        description={t("USER_NOT_FOUND_DESCRIPTION")}
        icon={<UserIcon className="h-7 w-7 text-gray-400" weight="duotone" />}
        title={t("USER_NOT_FOUND")}
      />
    );
  }

  const totalInventoryValue = profile.totalInventoryValue
    ? new Decimal(String(profile.totalInventoryValue)).toNumber()
    : 0;
  const totalCompletedTrades = profile.totalCompletedTrades ?? 0;
  const totalValueTraded = profile.totalValueTraded
    ? new Decimal(String(profile.totalValueTraded)).toNumber()
    : 0;
  const robloxProfileUrl = profile.robloxUserId
    ? `https://www.roblox.com/users/${profile.robloxUserId}/profile`
    : "https://www.roblox.com";

  return (
    <div className="w-full min-h-screen mx-auto px-3 sm:px-6 py-8 relative overflow-visible">
      <RadialGlow className="absolute -top-20 -left-20 w-80 h-80 opacity-15" />
      <RadialGlow className="absolute top-1/3 -right-32 w-96 h-96 opacity-10" />

      <motion.div
        animate="show"
        className="flex flex-col gap-6 w-full max-w-5xl mx-auto will-change-[opacity] relative z-10"
        initial="hidden"
        variants={pageVariants}
      >
        {/* Profile Header */}
        <motion.div
          className="flex items-center gap-5 will-change-transform"
          variants={itemVariants}
        >
          {avatarUrl && (
            <div className="relative">
              <div className="absolute -inset-1 rounded-xl bg-linear-to-br from-accent/30 via-accent/10 to-transparent blur-sm" />
              <Image
                alt={t("HEADER.AVATAR_ALT", {
                  name: profile.robloxDisplayName || profile.robloxUsername,
                })}
                className="rounded-xl border-2 border-border/60 relative"
                height={64}
                src={avatarUrl}
                width={64}
              />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-3xl font-bold text-white">
                {profile.robloxDisplayName || profile.robloxUsername}
              </h1>
              <a
                aria-label={t("HEADER.OPEN_ROBLOX_PROFILE")}
                className="inline-flex items-center justify-center h-7 w-7 rounded-md bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20 transition-colors"
                href={robloxProfileUrl}
                rel="nofollow noreferrer"
                target="_blank"
              >
                <ArrowSquareOutIcon size={14} />
              </a>
            </div>
            {profile.robloxUsername &&
              profile.robloxDisplayName !== profile.robloxUsername && (
                <p className="text-sm text-gray-500 mt-0.5">
                  @{profile.robloxUsername}
                </p>
              )}
          </div>
        </motion.div>

        {/* Stats Cards */}
        <motion.div
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 will-change-transform"
          variants={itemVariants}
        >
          <StatCard
            icon={<PackageIcon className={ICON_CLASSNAME} size={ICON_SIZE} />}
            label={t("STATS.TOTAL_INVENTORY_VALUE")}
          >
            <AnimatedNumber
              className="text-2xl font-bold text-white"
              decimals={2}
              duration={1}
              prefix={<CoinIcon className="h-5 w-5 text-accent inline mr-1" />}
              value={totalInventoryValue}
            />
          </StatCard>

          <StatCard
            icon={
              <ArrowsLeftRightIcon
                className={ICON_CLASSNAME}
                size={ICON_SIZE}
              />
            }
            label={t("STATS.COMPLETED_TRADES")}
          >
            <AnimatedNumber
              className="text-2xl font-bold text-white"
              decimals={0}
              duration={1}
              prefix=""
              value={totalCompletedTrades}
            />
          </StatCard>

          <StatCard
            icon={<TrendUpIcon className={ICON_CLASSNAME} size={ICON_SIZE} />}
            label={t("STATS.TOTAL_VALUE_TRADED")}
          >
            <AnimatedNumber
              className="text-2xl font-bold text-white"
              decimals={2}
              duration={1}
              prefix={<CoinIcon className="h-5 w-5 text-accent inline mr-1" />}
              value={totalValueTraded}
            />
          </StatCard>
        </motion.div>

        {/* Gradient Divider */}
        <div className="w-full h-px bg-linear-to-r from-transparent via-accent/30 to-transparent" />

        {/* Inventory Section */}
        <motion.div className="will-change-transform" variants={itemVariants}>
          <InventoryGrid inventory={inventory} />
        </motion.div>
      </motion.div>
    </div>
  );
}
