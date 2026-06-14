"use client";

import { Spinner } from "@heroui/react";
import {
  ArrowsLeftRightIcon,
  PackageIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import InventoryGrid from "@web/src/app/[locale]/users/[username]/_components/InventoryGrid";
import StatCard from "@web/src/app/[locale]/users/[username]/_components/StatCard";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { user } from "@web/src/lib/api/user";
import { useAuthStore } from "@web/src/stores/auth";
import { Decimal } from "decimal.js";
import { useTranslations } from "next-intl";
import ExportInventoryButton from "./ExportInventoryButton";
import ShareInventoryCard from "./ShareInventoryCard";

export default function YourInventory() {
  const t = useTranslations("INVENTORY_TRACKER.MINE");
  const { user: authUser, avatarUrl } = useAuthStore();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["account", "profile"],
    queryFn: user.getProfile,
    staleTime: 60_000,
  });

  const inventory = profile?.inventory ?? [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  if (!profile) return null;

  const totalInventoryValue = new Decimal(
    String(profile.totalInventoryValue ?? 0),
  ).toNumber();
  const totalCompletedTrades = profile.totalCompletedTrades ?? 0;
  const totalValueTraded = new Decimal(
    String(profile.totalValueTraded ?? 0),
  ).toNumber();

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">{t("TITLE")}</h2>
        <ExportInventoryButton
          avatarUrl={avatarUrl}
          displayName={
            authUser?.robloxDisplayName ?? authUser?.robloxUsername ?? ""
          }
          inventory={inventory}
          totalCompletedTrades={totalCompletedTrades}
          totalInventoryValue={totalInventoryValue}
          totalValueTraded={totalValueTraded}
          username={authUser?.robloxUsername ?? ""}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={
            <PackageIcon className={"text-accent min-w-[40px]"} size={40} />
          }
          label={t("TOTAL_INVENTORY_VALUE")}
        >
          <AnimatedNumber
            className="text-2xl font-bold text-white"
            decimals={2}
            duration={1}
            prefix={<CoinIcon className="mr-1 inline h-5 w-5 text-accent" />}
            value={totalInventoryValue}
          />
        </StatCard>
        <StatCard
          icon={
            <ArrowsLeftRightIcon
              className={"text-accent min-w-[40px]"}
              size={40}
            />
          }
          label={t("COMPLETED_TRADES")}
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
          icon={
            <TrendUpIcon className={"text-accent min-w-[40px]"} size={40} />
          }
          label={t("TOTAL_VALUE_TRADED")}
        >
          <AnimatedNumber
            className="text-2xl font-bold text-white"
            decimals={2}
            duration={1}
            prefix={<CoinIcon className="mr-1 inline h-5 w-5 text-accent" />}
            value={totalValueTraded}
          />
        </StatCard>
      </div>

      <ShareInventoryCard />

      <div className="h-px w-full bg-linear-to-r from-transparent via-accent/30 to-transparent" />

      <InventoryGrid inventory={inventory} />
    </section>
  );
}
