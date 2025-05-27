import { Button } from '@heroui/react';
import fallbackImage from '@web/public/images/fallbackItemImage.png';
import { InventoryItem, ItemRarity } from '@web/src/@types/api.responses';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import { abbreviatePrice } from '@web/src/lib/utils';
import { useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import Decimal from 'decimal.js';
import { AlertOctagonIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { memo, useCallback, useMemo } from 'react';

// ===== Component Parts =====

function MobileItemQuantity({ quantity }: { quantity: number }) {
  return (
    <span className="absolute top-1 right-1 z-10 text-xs font-medium text-gray-300">
      x{quantity}
    </span>
  );
}

function MobileInCartOverlay({
  isChroma,
  rarityColor,
}: {
  isChroma: boolean;
  rarityColor: string;
}) {
  const t = useTranslations();
  return (
    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
      <div
        className="bg-zinc-800 px-2 py-1 border-l-2"
        style={{
          borderColor: isChroma ? '#FE02D3' : rarityColor,
        }}
      >
        <span className="text-xs text-white">{t('PAGES.TRADE.COMMON.IN_CART')}</span>
      </div>
    </div>
  );
}

function MobileOverstockOverlay() {
  const t = useTranslations();
  return (
    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
      <div className="flex flex-col items-center justify-center">
        <AlertOctagonIcon className="h-5 w-5 text-yellow-500 mb-1" />
        <div className="bg-zinc-800/80 px-2 py-1 border-x-2 border-yellow-500/80">
          <span className="text-xs text-white/90 font-medium tracking-wider uppercase">
            {t('PAGES.TRADE.COMMON.OVERSTOCK')}
          </span>
        </div>
      </div>
    </div>
  );
}

function MobileQuantityControls({
  quantity,
  onIncrease,
  onDecrease,
  disabled = false,
}: {
  quantity: number;
  onIncrease: () => void;
  onDecrease: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="bg-gradient-to-r from-[#191D29] to-[#323A51] rounded-sm w-[80%] flex items-center h-6 outline outline-offset-[0px] outline-[1px] outline-[#323A51]">
      <Button
        isIconOnly
        className="h-full aspect-square rounded-l-sm rounded-r-none flex items-center justify-center min-w-0 p-0"
        isDisabled={disabled}
        variant="light"
        onPress={onDecrease}
      >
        <MinusIcon className="h-3 w-3" />
      </Button>
      <p className="flex-1 flex items-center justify-center text-white text-xs font-medium bg-gradient-to-r from-white to-gray-400 text-transparent bg-clip-text z-10">
        {quantity}
      </p>
      <Button
        isIconOnly
        className="h-full aspect-square rounded-l-none rounded-r-sm flex items-center justify-center min-w-0 p-0"
        isDisabled={disabled}
        variant="light"
        onPress={onIncrease}
      >
        <PlusIcon className="h-3 w-3" />
      </Button>
    </div>
  );
}

function MobileItemDetails({
  type,
  name,
  price,
  rarityColor,
}: {
  type: string;
  name: string;
  price: string;
  rarityColor: string;
}) {
  const displayPrice = useMemo(() => {
    const decimalPrice = new Decimal(price);
    if (decimalPrice.gte(1000)) {
      return abbreviatePrice(price);
    } else if (decimalPrice.gte(1)) {
      return decimalPrice.toFixed(1);
    } else {
      return decimalPrice.toFixed(0);
    }
  }, [price]);

  return (
    <div className="flex-1 flex flex-col justify-start w-full mt-0">
      {/* Type at top */}
      <p className="text-xs font-medium truncate" style={{ color: rarityColor }}>
        {type}
      </p>

      {/* Name with line clamp */}
      <p className="text-xs font-semibold text-white line-clamp-1 my-0">{name}</p>

      {/* Price below name */}
      <div className="flex items-center mt-0.5">
        <CoinIcon height={10} width={10} />
        <span className="text-xs font-medium text-gray-400 ml-0.5">{displayPrice}</span>
      </div>
    </div>
  );
}

// ===== Main Component =====

const MobileItemCard = ({
  item,
  isRight,
  quantity,
  isInCart = false,
  onClick,
  disabled = false,
  isOverstock = false,
}: {
  item: InventoryItem;
  isRight: boolean;
  quantity: number;
  isInCart?: boolean;
  onClick?: (item: InventoryItem) => void;
  disabled?: boolean;
  isOverstock?: boolean;
}) => {
  const t = useTranslations();
  // Simple mobile rarity colors
  const getRarityColor = (rarity: string): string => {
    switch (rarity) {
      case ItemRarity.UNIQUE:
        return '#D4AF37';
      case ItemRarity.CHROMA:
        return '#FE02D3';
      case ItemRarity.ANCIENT:
        return '#7952c2';
      case ItemRarity.GODLY:
        return '#9932CC';
      case ItemRarity.VINTAGE:
        return '#FFD700';
      case ItemRarity.LEGENDARY:
        return '#B22222';
      case ItemRarity.RARE:
        return '#3CB371';
      case ItemRarity.UNCOMMON:
        return '#4169E1';
      case ItemRarity.COMMON:
      default:
        return '#A9A9A9';
    }
  };

  // Get gradient based on rarity
  const getRarityGradient = (rarity: string): string => {
    switch (rarity) {
      case ItemRarity.UNIQUE:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(212,175,55,0.05) 100%)';
      case ItemRarity.CHROMA:
        return 'linear-gradient(180deg, rgba(10,12,20,0.9) 0%, rgba(217,0,0,0.03) 20%, rgba(224,218,50,0.03) 40%, rgba(1,216,3,0.03) 60%, rgba(0,208,218,0.03) 80%, rgba(62,15,214,0.03) 100%)';
      case ItemRarity.ANCIENT:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(121,82,194,0.08) 100%)';
      case ItemRarity.GODLY:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(153,50,204,0.08) 100%)';
      case ItemRarity.VINTAGE:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(255,215,0,0.05) 100%)';
      case ItemRarity.LEGENDARY:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(178,34,34,0.08) 100%)';
      case ItemRarity.RARE:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(60,179,113,0.08) 100%)';
      case ItemRarity.UNCOMMON:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(65,105,225,0.08) 100%)';
      case ItemRarity.COMMON:
      default:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(169,169,169,0.05) 100%)';
    }
  };

  // Special chroma properties
  const chromaBorder =
    'linear-gradient(90deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)';

  const rarityColor = useMemo(
    () => (item.chroma ? '#FE02D3' : getRarityColor(item.rarity)),
    [item.rarity, item.chroma]
  );

  const rarityGradient = useMemo(() => getRarityGradient(item.rarity), [item.rarity]);

  const itemPrice = isRight
    ? item.currentPrices?.sellPrice?.toString() || '0'
    : item.currentPrices?.buyPrice?.toString() || '0';

  const {
    selectedReceiveItems,
    selectedSendItems,
    removeItemFromSelectedSendItems,
    removeItemFromSelectedReceiveItems,
    reduceSendItemQuantity,
    reduceReceiveItemQuantity,
    increaseReceiveItemQuantity,
    increaseSendItemQuantity,
    addSendItem,
    addReceiveItem,
  } = useProductsStore();

  const { activeTrade } = useTradeStore();
  const hasActiveTrade = !!activeTrade;

  const selectedItem = useMemo(() => {
    const selectedItems = isRight ? selectedReceiveItems : selectedSendItems;
    return selectedItems.find((itm) => itm.id === item.id);
  }, [isRight, item.id, selectedReceiveItems, selectedSendItems]);

  const isSelected = !!selectedItem;

  // const handleRemoveItem = useCallback(() => {
  //   if (hasActiveTrade) return;

  //   if (isRight) {
  //     removeItemFromSelectedReceiveItems(item);
  //   } else {
  //     removeItemFromSelectedSendItems(item);
  //   }
  // }, [
  //   isRight,
  //   item,
  //   removeItemFromSelectedReceiveItems,
  //   removeItemFromSelectedSendItems,
  //   hasActiveTrade,
  // ]);

  const handleReduceQty = useCallback(() => {
    if (hasActiveTrade) return;

    if (isRight) {
      reduceReceiveItemQuantity(item);
    } else {
      reduceSendItemQuantity(item);
    }
  }, [isRight, item, reduceReceiveItemQuantity, reduceSendItemQuantity, hasActiveTrade]);

  const handleIncreaseQty = useCallback(() => {
    if (hasActiveTrade) return;

    if (isRight) {
      increaseReceiveItemQuantity(item);
    } else {
      increaseSendItemQuantity(item);
    }
  }, [isRight, item, increaseReceiveItemQuantity, increaseSendItemQuantity, hasActiveTrade]);

  const handleClick = useCallback(() => {
    if (hasActiveTrade || disabled || isOverstock) return;

    if (!onClick) {
      if (isSelected) {
        return handleIncreaseQty();
      }

      if (isRight && !isInCart && !isSelected) {
        addReceiveItem(item);
      } else if (!isRight && !isInCart && !isSelected) {
        addSendItem(item);
      }

      if (isRight && isInCart) {
        removeItemFromSelectedReceiveItems(item);
      } else if (!isRight && isInCart) {
        removeItemFromSelectedSendItems(item);
      }
    } else {
      onClick(item);
    }
  }, [
    onClick,
    isRight,
    isInCart,
    isSelected,
    handleIncreaseQty,
    addReceiveItem,
    item,
    addSendItem,
    removeItemFromSelectedReceiveItems,
    removeItemFromSelectedSendItems,
    hasActiveTrade,
    disabled,
    isOverstock,
  ]);

  return (
    <div className="relative h-full w-full">
      <div
        className="h-full w-full flex flex-col relative overflow-hidden"
        style={{
          background: rarityGradient,
          borderBottom: item.chroma ? 'none' : `2px solid ${rarityColor}`,
        }}
      >
        {/* Rainbow static border for chroma items */}
        {item.chroma && (
          <div
            className="absolute bottom-0 left-0 right-0 h-[2px]"
            style={{
              background: chromaBorder,
            }}
          />
        )}

        {/* Simple quantity indicator */}
        {quantity ? <MobileItemQuantity quantity={quantity} /> : null}

        <button
          className={`h-full w-full text-start flex flex-col relative overflow-hidden ${disabled || isOverstock ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
          disabled={disabled || hasActiveTrade || isOverstock}
          onClick={handleClick}
        >
          <div className="h-full w-full flex flex-col p-1.5">
            {/* Image section - centered and larger */}
            <div className="flex justify-center items-center flex-grow-0 mb-0.5 w-full">
              <div className="relative w-16 h-16">
                <Image
                  priority
                  alt={item.displayName}
                  className="object-contain"
                  height={250}
                  quality={75}
                  src={item.image || fallbackImage}
                  width={250}
                />
              </div>
            </div>

            {/* Item details component */}
            <MobileItemDetails
              name={item.displayName}
              price={itemPrice}
              rarityColor={rarityColor}
              type={item.type}
            />
          </div>
        </button>

        {/* In cart overlay */}
        {isInCart && <MobileInCartOverlay isChroma={item.chroma} rarityColor={rarityColor} />}

        {/* Overstock overlay */}
        {isOverstock && <MobileOverstockOverlay />}

        {/* Quantity controls - only show when item is selected */}
        {isSelected && !isInCart && !isOverstock && (
          <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center p-1">
            <MobileQuantityControls
              disabled={hasActiveTrade}
              quantity={selectedItem?.selectedQuantity || quantity}
              onDecrease={handleReduceQty}
              onIncrease={handleIncreaseQty}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default memo(MobileItemCard);
