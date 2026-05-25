import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import {
  CHROMA_BORDER,
  CHROMA_COLOR,
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { itemSlug } from "@web/src/components/value-sheet/utils";
import { Link } from "@web/src/i18n/navigation";
import { abbreviatePrice } from "@web/src/lib/utils";
import { Decimal } from "decimal.js";
import Image from "next/image";
import { memo, useMemo } from "react";

const ItemCard = memo(function ItemCard({
  item,
}: {
  item: ItemDetailsQuantityResponseDto;
}) {
  const rarityColor = item.chroma ? CHROMA_COLOR : getRarityColor(item.rarity);
  const rarityGradient = getRarityGradient(item.rarity);
  const displayName = item.chroma
    ? `Chroma ${item.displayName}`
    : item.displayName;
  const price = item.currentPrices?.marketPrice?.toString() || "0";

  const displayPrice = useMemo(() => {
    const decimalPrice = new Decimal(price);
    if (decimalPrice.gte(1000)) return abbreviatePrice(price);
    if (decimalPrice.gte(1)) return decimalPrice.toFixed(1);
    return decimalPrice.toFixed(0);
  }, [price]);

  return (
    <Link
      href={{
        pathname: "/mm2-values/[slug]",
        params: { slug: itemSlug(item.displayName, item.chroma) },
      }}
      className="relative block aspect-square w-full select-none overflow-hidden transition-transform hover:scale-[1.02]"
      style={{
        background: rarityGradient,
        borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
      }}
    >
      {item.chroma && (
        <div
          className="absolute bottom-0 left-0 right-0 z-50 h-0.5"
          style={{ background: CHROMA_BORDER }}
        />
      )}

      <div className="absolute inset-x-2 top-2 bottom-12">
        <Image
          fill
          unoptimized
          alt={displayName}
          className="object-contain"
          quality={70}
          sizes="(max-width: 768px) 25vw, (max-width: 1280px) 16vw, 12vw"
          src={item.image || fallbackImage}
        />
      </div>

      <div className="absolute inset-x-0 bottom-0 px-1.5 pb-1 pt-3 bg-linear-to-t from-black/75 via-black/40 to-transparent">
        <p
          className="text-[10px] font-semibold uppercase tracking-wide truncate"
          style={{ color: rarityColor }}
        >
          {item.type}
        </p>
        <p className="text-[11px] font-semibold text-white/90 line-clamp-1">
          {displayName}
        </p>
        <div className="flex items-center mt-0.5">
          <CoinIcon className="w-3 h-3" />
          <span className="text-[11px] font-medium text-white/70 ml-0.5">
            {displayPrice}
          </span>
        </div>
      </div>
    </Link>
  );
});

export default ItemCard;
