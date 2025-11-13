import {
  ChartBarIcon,
  HeadphonesIcon,
  PackageIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { StatisticCard } from "./StatisticCard";

export const StatsSection = () => {
  return (
    <section className="border-y border-[#EA384D]/10 bg-[#0F121C]/70 backdrop-blur-md">
      <div className="container mx-auto px-4 py-6 sm:py-8">
        <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <StatisticCard compact icon={HeadphonesIcon} label="Live Support" value="24/7" />
          <StatisticCard
            compact
            delay={0.1}
            icon={PackageIcon}
            label="Available Items"
            value={50000}
          />
          <StatisticCard
            compact
            delay={0.2}
            icon={ChartBarIcon}
            label="Completed Trades"
            value={2000000}
          />
          <StatisticCard
            compact
            delay={0.3}
            icon={UsersThreeIcon}
            label="Active Users"
            value={200000}
          />
        </div>
      </div>
    </section>
  );
};
