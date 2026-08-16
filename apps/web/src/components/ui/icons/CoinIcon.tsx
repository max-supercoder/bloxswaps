import { cn } from "@heroui/react";
import CoinPng from "@web/public/images/coin.png";
import Image from "next/image";

const CoinIcon = function CoinIcon({
  alt = "coin",
  className,
  sizes = "16px",
}: {
  alt?: string;
  className?: string;
  sizes?: string;
}) {
  return (
    <span className={cn("relative w-4 h-4", className)}>
      <Image
        fill
        alt={alt}
        className="object-fill"
        sizes={sizes}
        src={CoinPng}
      />
    </span>
  );
};

export default CoinIcon;
