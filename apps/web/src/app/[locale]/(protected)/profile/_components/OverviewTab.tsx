"use client";

import { Spinner } from "@heroui/react";
import { LinkSimpleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { usePastTradesQuery } from "@web/src/hooks/user/useTradesQuery";
import { user } from "@web/src/lib/api/user";
import { useAuthStore } from "@web/src/stores/auth";
import { Decimal } from "decimal.js";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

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
  const config = statusConfig[data.name] ?? {
    label: data.name,
    color: "var(--muted)",
  };

  return (
    <div className="bg-overlay border border-white/6 rounded-lg px-3 py-2 shadow-xl">
      <div className="flex items-center gap-2">
        <div
          className="w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: config.color }}
        />
        <span className="text-foreground text-sm font-medium">
          {config.label}
        </span>
      </div>
      <p className="text-foreground/60 text-xs mt-1">
        {data.value} {tradesLabel} ({data.payload.percentage})
      </p>
    </div>
  );
}

export default function OverviewTab() {
  const t = useTranslations("PROFILE");
  const { user: authUser } = useAuthStore();

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["account", "profile"],
    queryFn: user.getProfile,
    staleTime: 60_000,
  });

  const { data: pastTrades, isLoading: tradesLoading } = usePastTradesQuery();

  const isLoading = profileLoading || tradesLoading;

  const totalInventoryValue = profile?.totalInventoryValue
    ? new Decimal(String(profile.totalInventoryValue)).toNumber()
    : 0;
  const totalCompletedTrades = profile?.totalCompletedTrades ?? 0;
  const totalValueTraded = profile?.totalValueTraded
    ? new Decimal(String(profile.totalValueTraded)).toNumber()
    : 0;

  const statusConfig = useMemo(
    () => ({
      COMPLETED: {
        label: t("OVERVIEW.STATUS.COMPLETED"),
        color: "var(--success)",
      },
      CANCELLED: {
        label: t("OVERVIEW.STATUS.CANCELLED"),
        color: "var(--danger)",
      },
      PARTIALLY_COMPLETED: {
        label: t("OVERVIEW.STATUS.PARTIALLY_COMPLETED"),
        color: "var(--warning)",
      },
      IN_PROGRESS: {
        label: t("OVERVIEW.STATUS.IN_PROGRESS"),
        color: "var(--accent)",
      },
    }),
    [t],
  );

  // TODO: replace with dedicated profile/trade-status-breakdown endpoint once backend exposes it — currently only reflects the first page of past trades
  const tradeBreakdown = useMemo(() => {
    if (!pastTrades?.items.length) return [];

    const counts: Record<string, number> = {};
    for (const trade of pastTrades.items) {
      counts[trade.status] = (counts[trade.status] || 0) + 1;
    }

    const total = pastTrades.items.length;
    return Object.entries(counts)
      .map(([status, count]) => ({
        name: status,
        value: count,
        percentage: `${((count / total) * 100).toFixed(1)}%`,
      }))
      .sort((a, b) => b.value - a.value);
  }, [pastTrades?.items]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  return (
    <motion.div
      animate="show"
      className="flex flex-col gap-6 will-change-[opacity]"
      initial="hidden"
      variants={containerVariants}
    >
      {/* Applied Affiliate Code */}
      <motion.div className="will-change-transform" variants={cardVariants}>
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.02] p-4">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-accent/10 shrink-0">
            <LinkSimpleIcon className="h-4 w-4 text-accent" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.08em] text-foreground/40">
              {t("OVERVIEW.APPLIED_AFFILIATE_CODE")}
            </p>
            <p className="text-foreground font-medium font-mono mt-0.5">
              {authUser?.appliedCode || t("OVERVIEW.NO_CODE_APPLIED")}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Stat Cards */}
      <motion.div
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 will-change-transform"
        variants={containerVariants}
      >
        <motion.div className="will-change-transform" variants={cardVariants}>
          <div className="rounded-xl bg-white/[0.02] p-5">
            <p className="text-[11px] uppercase tracking-[0.08em] text-foreground/40">
              {t("OVERVIEW.TOTAL_TRADES")}
            </p>
            <AnimatedNumber
              className="text-2xl font-bold text-foreground mt-1.5"
              decimals={0}
              duration={1}
              prefix=""
              value={totalCompletedTrades}
            />
          </div>
        </motion.div>

        <motion.div className="will-change-transform" variants={cardVariants}>
          <div className="rounded-xl bg-white/[0.02] p-5">
            <p className="text-[11px] uppercase tracking-[0.08em] text-foreground/40">
              {t("OVERVIEW.TOTAL_VALUE_TRADED")}
            </p>
            <AnimatedNumber
              className="text-2xl font-bold text-foreground mt-1.5"
              decimals={2}
              duration={1}
              prefix={<CoinIcon className="h-5 w-5 text-accent inline me-1" />}
              value={totalValueTraded}
            />
          </div>
        </motion.div>

        <motion.div className="will-change-transform" variants={cardVariants}>
          <div className="rounded-xl bg-white/[0.02] p-5">
            <p className="text-[11px] uppercase tracking-[0.08em] text-foreground/40">
              {t("OVERVIEW.TOTAL_INVENTORY_VALUE")}
            </p>
            <AnimatedNumber
              className="text-2xl font-bold text-foreground mt-1.5"
              decimals={2}
              duration={1}
              prefix={<CoinIcon className="h-5 w-5 text-accent inline me-1" />}
              value={totalInventoryValue}
            />
          </div>
        </motion.div>
      </motion.div>

      {/* Pie Chart + Legend */}
      {tradeBreakdown.length > 0 && (
        <motion.div className="will-change-transform" variants={cardVariants}>
          <div className="border-t border-white/[0.06] pt-6">
            <p className="text-[11px] uppercase tracking-[0.08em] text-foreground/40 mb-4">
              {t("OVERVIEW.TRADE_STATUS_BREAKDOWN")}
            </p>
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="w-full md:w-1/2 h-[220px]">
                <ResponsiveContainer height="100%" width="100%">
                  <PieChart>
                    <Pie
                      cx="50%"
                      cy="50%"
                      data={tradeBreakdown}
                      dataKey="value"
                      innerRadius={50}
                      nameKey="name"
                      outerRadius={90}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {tradeBreakdown.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={
                            statusConfig[entry.name]?.color ?? "var(--muted)"
                          }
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

              <div className="flex flex-col w-full md:w-1/2">
                {tradeBreakdown.map((entry) => {
                  const config = statusConfig[entry.name] ?? {
                    label: entry.name,
                    color: "var(--muted)",
                  };
                  return (
                    <div
                      key={entry.name}
                      className="flex items-center justify-between px-2 py-2.5 border-b border-white/[0.04] last:border-b-0"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: config.color }}
                        />
                        <span className="text-sm text-foreground/80">
                          {config.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-foreground font-medium">
                          {entry.value}
                        </span>
                        <span className="text-xs text-foreground/40 w-12 text-right">
                          {entry.percentage}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Empty state */}
      {!totalCompletedTrades && !tradeBreakdown.length && (
        <motion.div className="will-change-transform" variants={cardVariants}>
          <div className="rounded-xl bg-white/[0.02] p-8 text-center">
            <p className="text-foreground/60">{t("OVERVIEW.NO_TRADES")}</p>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
