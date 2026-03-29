"use client";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useAuthStore } from "@web/src/stores/auth";
import EarnCoinsModal from "./EarnCoinsModal";

export default function Balance() {
  const siteBalance = useAuthStore((s) => s.siteBalance);

  return (
    <EarnCoinsModal
      trigger={
        <button
          type="button"
          aria-label="View balance and earn coins"
          className="relative h-9 min-h-9 min-w-11 cursor-pointer rounded-lg bg-linear-to-r from-yellow-500/30 via-yellow-400/15 to-white/6 p-px transition-all duration-500 ease-in-out hover:from-yellow-500/40 hover:via-yellow-400/20 focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        >
          <div className="relative flex h-full items-center justify-center gap-1.5 rounded-[calc(0.5rem-1px)] bg-[#161720] px-3 before:absolute before:inset-0 before:bg-radial-[70%_120%_at_0%_30%] before:from-yellow-500/25 before:to-transparent">
            <AnimatedNumber
              scaleUpOnChange
              showChangeIndicator
              className="flex gap-2 text-xs font-semibold text-white/90!"
              indicatorDirection="down"
              prefix={<CoinIcon />}
              value={siteBalance}
            />
          </div>
        </button>
      }
    />
  );
}
