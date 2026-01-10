import { cn } from "@heroui/react";
import CoinPng from "@web/public/images/coin.png";
import Image from "next/image";

const CoinIcon = function CoinIcon({ className }: { className?: string }) {
  // Todo: make a much better implementation
  return (
    <span className={cn("relative w-4 h-4", className)}>
      <Image fill alt="coin" className="object-fill" src={CoinPng} />
    </span>
  );
};

export default CoinIcon;
