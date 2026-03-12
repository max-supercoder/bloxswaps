"use client";

import { Card, Spinner } from "@heroui/react";
import { LinkSimpleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { usePastTradesQuery } from "@web/src/hooks/user/useTradesQuery";
import { inventory } from "@web/src/lib/api/inventory";
import { useAuthStore } from "@web/src/stores/auth";
import { Decimal } from "decimal.js";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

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

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
    payload: { percentage: string };
  }>;
  statusConfig: Record<string, { label: string; color: string }>;
  tradesLabel: string;
}

function CustomTooltip({
  active,
  payload,
  statusConfig,
  tradesLabel,
}: CustomTooltipProps) {
  const data = active ? payload?.[0] : undefined;
  if (!data) return null;
  const config = statusConfig[data.name] || {
    label: data.name,
    color: "#6b7280",
  };

  return (
    <div className="bg-[#0A0A0B] border border-[#1A1A1D]/50 rounded-lg px-3 py-2 shadow-xl">
      <div className="flex items-center gap-2">
        <div
          className="w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: config.color }}
        />
        <span className="text-white text-sm font-medium">{config.label}</span>
      </div>
      <p className="text-gray-400 text-xs mt-1">
        {data.value} {tradesLabel} ({data.payload.percentage})
      </p>
    </div>
  );
}

export default function OverviewTab() {
  const t = useTranslations("PROFILE");
  const { user } = useAuthStore();
  const { data: trades, isLoading } = usePastTradesQuery();
  const { data: userInventory } = useQuery({
    queryKey: ["user-inventory", "overview"],
    queryFn: inventory.get,
    staleTime: 60_000,
  });
  const { data: marketItems } = useQuery({
    queryKey: ["items", "overview-market-prices"],
    queryFn: inventory.getItems,
    staleTime: 60_000,
  });
  const marketPriceByItemId = useMemo(
    () =>
      new Map(
        (marketItems ?? []).map((item) => [
          item.id,
          new Decimal(String(item.currentPrices?.marketPrice ?? 0)),
        ]),
      ),
    [marketItems],
  );
  const totalInventoryValue = useMemo(() => {
    if (!userInventory?.length) return 0;
    return userInventory
      .reduce((acc, item) => {
        const quantity = item.userQuantity ?? 0;
        const unitValue = marketPriceByItemId.get(item.id) ?? new Decimal(0);
        return acc.add(unitValue.mul(quantity));
      }, new Decimal(0))
      .toNumber();
  }, [userInventory, marketPriceByItemId]);
  const statusConfig = useMemo(
    () => ({
      COMPLETED: { label: t("OVERVIEW.STATUS.COMPLETED"), color: "#22c55e" },
      CANCELLED: { label: t("OVERVIEW.STATUS.CANCELLED"), color: "#ef4444" },
      PARTIALLY_COMPLETED: {
        label: t("OVERVIEW.STATUS.PARTIALLY_COMPLETED"),
        color: "#f97316",
      },
      IN_PROGRESS: {
        label: t("OVERVIEW.STATUS.IN_PROGRESS"),
        color: "#3b82f6",
      },
    }),
    [t],
  );

  const stats = useMemo(() => {
    if (!trades?.length) {
      return {
        total: 0,
        completedRate: 0,
        totalValue: 0,
        breakdown: [],
      };
    }

    const counts: Record<string, number> = {};
    let totalValue = new Decimal(0);

    for (const trade of trades) {
      counts[trade.status] = (counts[trade.status] || 0) + 1;
      if (trade.userItemsValue) {
        if (
          trade.status !== "COMPLETED" &&
          trade.status !== "PARTIALLY_COMPLETED"
        )
          continue;
        totalValue = totalValue.add(new Decimal(String(trade.userItemsValue)));
      }
    }

    const total = trades.length;
    const completed = counts.COMPLETED || 0;

    const breakdown = Object.entries(counts)
      .map(([status, count]) => ({
        name: status,
        value: count,
        percentage: `${((count / total) * 100).toFixed(1)}%`,
      }))
      .sort((a, b) => b.value - a.value);

    return {
      total,
      completedRate: total > 0 ? (completed / total) * 100 : 0,
      totalValue: totalValue.toNumber(),
      breakdown,
    };
  }, [trades]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  if (!trades?.length) {
    return (
      <motion.div
        animate="show"
        className="flex flex-col gap-4 will-change-[opacity]"
        initial="hidden"
        variants={containerVariants}
      >
        <motion.div className="will-change-transform" variants={cardVariants}>
          <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
            <div className="flex items-start gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-accent/10 border border-accent/20 shrink-0">
                <LinkSimpleIcon className="h-4 w-4 text-accent" />
              </div>
              <div>
                <p className="text-xs text-gray-400">
                  {t("OVERVIEW.APPLIED_AFFILIATE_CODE")}
                </p>
                <p className="text-white font-medium font-mono">
                  {user?.appliedCode || t("OVERVIEW.NO_CODE_APPLIED")}
                </p>
              </div>
            </div>
          </Card>
        </motion.div>
        <motion.div className="will-change-transform" variants={cardVariants}>
          <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
            <p className="text-gray-400 text-xs font-medium">
              {t("OVERVIEW.TOTAL_INVENTORY_VALUE")}
            </p>
            <AnimatedNumber
              className="text-2xl font-bold text-white mt-1"
              decimals={2}
              duration={1}
              prefix={
                <CoinIcon className="h-5 w-5 text-[#EA384D] inline me-1" />
              }
              value={totalInventoryValue}
            />
          </Card>
        </motion.div>
        <motion.div className="will-change-transform" variants={cardVariants}>
          <Card className="p-8 bg-[#0A0A0B] border border-[#1A1A1D]/50 rounded-xl text-center">
            <p className="text-gray-400">{t("OVERVIEW.NO_TRADES")}</p>
          </Card>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      animate="show"
      className="flex flex-col gap-4 will-change-[opacity]"
      initial="hidden"
      variants={containerVariants}
    >
      <motion.div className="will-change-transform" variants={cardVariants}>
        <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-accent/10 border border-accent/20 shrink-0">
              <LinkSimpleIcon className="h-4 w-4 text-accent" />
            </div>
            <div>
              <p className="text-xs text-gray-400">
                {t("OVERVIEW.APPLIED_AFFILIATE_CODE")}
              </p>
              <p className="text-white font-medium font-mono">
                {user?.appliedCode || t("OVERVIEW.NO_CODE_APPLIED")}
              </p>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Stat Cards */}
      <motion.div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 will-change-transform"
        variants={containerVariants}
      >
        <motion.div className="will-change-transform" variants={cardVariants}>
          <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
            <p className="text-gray-400 text-xs font-medium">
              {t("OVERVIEW.TOTAL_TRADES")}
            </p>
            <AnimatedNumber
              className="text-2xl font-bold text-white mt-1"
              decimals={0}
              duration={1}
              prefix=""
              value={stats.total}
            />
          </Card>
        </motion.div>

        <motion.div className="will-change-transform" variants={cardVariants}>
          <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
            <p className="text-gray-400 text-xs font-medium">
              {t("OVERVIEW.COMPLETION_RATE")}
            </p>
            <AnimatedNumber
              className="text-2xl font-bold text-white mt-1"
              decimals={1}
              duration={1}
              prefix=""
              suffix="%"
              value={stats.completedRate}
            />
          </Card>
        </motion.div>

        <motion.div className="will-change-transform" variants={cardVariants}>
          <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
            <p className="text-gray-400 text-xs font-medium">
              {t("OVERVIEW.TOTAL_VALUE_TRADED")}
            </p>
            <AnimatedNumber
              className="text-2xl font-bold text-white mt-1"
              decimals={2}
              duration={1}
              prefix={
                <CoinIcon className="h-5 w-5 text-[#EA384D] inline me-1" />
              }
              value={stats.totalValue}
            />
          </Card>
        </motion.div>

        <motion.div className="will-change-transform" variants={cardVariants}>
          <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
            <p className="text-gray-400 text-xs font-medium">
              {t("OVERVIEW.TOTAL_INVENTORY_VALUE")}
            </p>
            <AnimatedNumber
              className="text-2xl font-bold text-white mt-1"
              decimals={2}
              duration={1}
              prefix={
                <CoinIcon className="h-5 w-5 text-[#EA384D] inline me-1" />
              }
              value={totalInventoryValue}
            />
          </Card>
        </motion.div>
      </motion.div>

      {/* Pie Chart + Legend */}
      <motion.div className="will-change-transform" variants={cardVariants}>
        <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
          <h3 className="text-white font-medium mb-4">
            {t("OVERVIEW.TRADE_STATUS_BREAKDOWN")}
          </h3>
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="w-full md:w-1/2 h-[220px]">
              <ResponsiveContainer height="100%" width="100%">
                <PieChart>
                  <Pie
                    cx="50%"
                    cy="50%"
                    data={stats.breakdown}
                    dataKey="value"
                    innerRadius={50}
                    nameKey="name"
                    outerRadius={90}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {stats.breakdown.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={statusConfig[entry.name]?.color || "#6b7280"}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={
                      <CustomTooltip
                        statusConfig={statusConfig}
                        tradesLabel={t("OVERVIEW.TRADES_LABEL")}
                      />
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-col gap-2.5 w-full md:w-1/2">
              {stats.breakdown.map((entry) => {
                const config = statusConfig[entry.name] || {
                  label: entry.name,
                  color: "#6b7280",
                };
                return (
                  <div
                    key={entry.name}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/5"
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: config.color }}
                      />
                      <span className="text-sm text-gray-300">
                        {config.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm text-white font-medium">
                        {entry.value}
                      </span>
                      <span className="text-xs text-gray-500 w-12 text-right">
                        {entry.percentage}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
