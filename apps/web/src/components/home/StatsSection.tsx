import { BarChart3, HeadphonesIcon, Package, Users2 } from "lucide-react";
import { StatisticCard } from "./StatisticCard";

export const StatsSection = () => {
  return (
    <section className="border-y border-[#EA384D]/10 bg-[#0F121C]/70 backdrop-blur-md">
      <div className="container mx-auto px-4 py-6 sm:py-8">
        <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <StatisticCard compact icon={HeadphonesIcon} label="Live Support" value="24/7" />
          <StatisticCard compact delay={0.1} icon={Package} label="Available Items" value={50000} />
          <StatisticCard
            compact
            delay={0.2}
            icon={BarChart3}
            label="Completed Trades"
            value={2000000}
          />
          <StatisticCard compact delay={0.3} icon={Users2} label="Active Users" value={200000} />
        </div>
      </div>
    </section>
  );
};
