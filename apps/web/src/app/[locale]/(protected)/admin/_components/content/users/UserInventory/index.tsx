"use client";

import { Separator, Spinner } from "@heroui/react";
import {
  ArrowsLeftRightIcon,
  PackageIcon,
  TrendUpIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import InventoryGrid from "@web/src/components/profile/InventoryGrid";
import StatCard from "@web/src/components/profile/StatCard";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useUserProfileQuery } from "@web/src/hooks/admin/useUserProfileQuery";
import { ApiError } from "@web/src/lib/api/instance";
import { useAdminStore } from "@web/src/stores/admin";
import { Decimal } from "decimal.js";
import { motion } from "motion/react";
import { useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../../constants";

const ICON_SIZE = 40;
const ICON_CLASSNAME = "text-accent min-w-[40px]";

export default function UserInventory() {
  const { selectedUser } = useAdminStore();
  const { data: profile, isLoading, error } = useUserProfileQuery();
  // Callback ref rather than useRef — Virtuoso needs a re-render once the scroll container mounts
  const [scrollParent, setScrollParent] = useState<HTMLDivElement | null>(null);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  if (error) {
    const noAccount = error instanceof ApiError && error.status === 404;
    return (
      <div className="text-center py-14 px-6 bg-background rounded-md border border-border/30">
        <WarningCircleIcon className="mx-auto text-gray-500 mb-3" size={32} />
        <p className="text-gray-400 mb-1">
          {noAccount ? "No BloxSwaps account" : "Failed to load inventory"}
        </p>
        <p className="text-xs text-gray-500">
          {noAccount
            ? `${selectedUser?.username ?? "This Roblox user"} has never signed up on BloxSwaps`
            : error.message}
        </p>
      </div>
    );
  }

  if (!profile) return null;

  const totalInventoryValue = new Decimal(
    String(profile.totalInventoryValue ?? 0),
  ).toNumber();
  const totalValueTraded = new Decimal(
    String(profile.totalValueTraded ?? 0),
  ).toNumber();

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <div className="mb-4">
        <h3 className="text-white text-sm font-bold mb-1">Inventory</h3>
        <p className="text-xs text-gray-400">
          Profile and inventory for {profile.robloxUsername}, as it appears on
          their public page
        </p>
      </div>

      <motion.div
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        variants={ADMIN_ANIMATION_VARIANTS.cardLift}
      >
        <StatCard
          icon={<PackageIcon className={ICON_CLASSNAME} size={ICON_SIZE} />}
          label="Inventory Value"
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
            <ArrowsLeftRightIcon className={ICON_CLASSNAME} size={ICON_SIZE} />
          }
          label="Completed Trades"
        >
          <AnimatedNumber
            className="text-2xl font-bold text-white"
            decimals={0}
            duration={1}
            prefix=""
            value={profile.totalCompletedTrades ?? 0}
          />
        </StatCard>

        <StatCard
          icon={<TrendUpIcon className={ICON_CLASSNAME} size={ICON_SIZE} />}
          label="Value Traded"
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

      <Separator className="bg-surface/50" />

      <div
        ref={setScrollParent}
        className="max-h-[65vh] overflow-auto [scrollbar-gutter:stable]"
      >
        <InventoryGrid
          inventory={profile.inventory ?? []}
          scrollParent={scrollParent ?? undefined}
        />
      </div>
    </motion.div>
  );
}
