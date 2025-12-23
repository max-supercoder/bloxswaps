"use client";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useAuthStore } from "@web/src/stores/auth";

export default function Balance() {
  const { siteBalance } = useAuthStore();

  return (
    <div className="relative h-10 p-[11px] bg-yellow-shine shadow-custom rounded-md transition-all duration-500 ease-in-out justify-center items-center gap-1.5 flex">
      <AnimatedNumber
        scaleUpOnChange
        showChangeIndicator
        className="flex gap-2 text-white! text-xs font-semibold"
        indicatorDirection="down"
        prefix={<CoinIcon />}
        value={siteBalance}
      />
    </div>
  );
}
