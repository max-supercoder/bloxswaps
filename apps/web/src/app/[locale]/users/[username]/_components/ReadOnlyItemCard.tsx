import fallbackImage from "@web/public/images/fallbackItemImage.png";
import type { InventoryItem } from "@web/src/@types/api.responses";
import {
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import { Decimal } from "decimal.js";
import Image from "next/image";
import { memo, useMemo } from "react";

const ReadOnlyItemCard = memo(function ReadOnlyItemCard({
  item,
}: {
  item: InventoryItem;
}) {
  const chromaBorder =
    "linear-gradient(90deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)";
  const rarityColor = item.chroma ? "#FE02D3" : getRarityColor(item.rarity);
  const rarityGradient = getRarityGradient(item.rarity);
  const price = item.currentPrices?.sellPrice?.toString() || "0";

  const displayPrice = useMemo(() => {
    const decimalPrice = new Decimal(price);
    if (decimalPrice.gte(1000)) return abbreviatePrice(price);
    if (decimalPrice.gte(1)) return decimalPrice.toFixed(1);
    return decimalPrice.toFixed(0);
  }, [price]);

  return (
    <div className="relative h-full w-full select-none">
      <div
        className="h-full w-full flex flex-col relative overflow-hidden"
        style={{
          background: rarityGradient,
          borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
        }}
      >
        {item.chroma && (
          <div
            className="absolute bottom-0 left-0 right-0 h-0.5"
            style={{ background: chromaBorder }}
          />
        )}

        {item.userQuantity > 1 && (
          <span className="absolute top-1 right-1 z-10 text-[10px] font-semibold px-1 rounded bg-black/40 text-white/80">
            x{item.userQuantity}
          </span>
        )}

        <div className="h-full w-full flex flex-col p-1.5">
          <div className="flex justify-center items-center grow-0 mb-0.5 w-full">
            <div className="relative w-16 h-16">
              <Image
                unoptimized
                alt={item.displayName}
                className="object-contain"
                height={200}
                quality={70}
                src={item.image || fallbackImage}
                width={200}
              />
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-start w-full mt-0">
            <p
              className="text-[10px] font-semibold truncate uppercase tracking-wide"
              style={{ color: rarityColor }}
            >
              {item.type}
            </p>
            <p className="text-[11px] font-semibold text-white/90 line-clamp-1 my-0">
              {item.displayName}
            </p>
            <div className="flex items-center mt-0.5">
              <CoinIcon className="w-3 h-3" />
              <span className="text-[11px] font-medium text-white/50 ml-0.5">
                {displayPrice}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default ReadOnlyItemCard;
