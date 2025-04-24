import { cn } from '@heroui/react';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import Logo from '@web/src/components/ui/icons/Logo';
import { useProductsStore } from '@web/src/stores/products';
import { memo, useMemo } from 'react';

const Counter = function Counter({
  value,
  isRight,
  isItemCount,
}: {
  value: number;
  isRight?: boolean;
  isItemCount?: boolean;
}) {
  const formattedValue = isItemCount ? value.toFixed(0) : value.toFixed(2);

  return (
    <div className={cn('max-w-[60px] min-w-8', isRight ? 'text-right' : 'text-left')}>
      {formattedValue}
    </div>
  );
};

interface MobileTradeButtonProps {
  openCartModal: () => void;
}

const MobileTradeButton: React.FC<MobileTradeButtonProps> = ({ openCartModal }) => {
  const { selectedSendItems, selectedReceiveItems } = useProductsStore();

  const totalSendValue = useMemo(() => {
    return selectedSendItems.reduce(
      (acc, item) => acc + (Number(item.currentPrices.buyPrice) || 0) * item.selectedQuantity,
      0
    );
  }, [selectedSendItems]);

  const totalReceiveValue = useMemo(() => {
    return selectedReceiveItems.reduce(
      (acc, item) => acc + (Number(item.currentPrices.sellPrice) || 0) * item.selectedQuantity,
      0
    );
  }, [selectedReceiveItems]);

  const totalSendItemCount = useMemo(() => {
    return selectedSendItems.reduce((acc, item) => acc + item.selectedQuantity, 0);
  }, [selectedSendItems]);

  const totalReceiveItemCount = useMemo(() => {
    return selectedReceiveItems.reduce((acc, item) => acc + item.selectedQuantity, 0);
  }, [selectedReceiveItems]);

  return (
    <div className="flex justify-center items-center bg-transparent p-2 absolute bottom-0 left-0 w-full z-50">
      <button
        className="mb-2 bg-btn-grad w-full shadow-md shadow-black/50 rounded-md h-14 overflow-visible relative"
        type="button"
        onClick={openCartModal}
      >
        <div className="flex justify-between items-center w-full h-full font-[inherit] py-1 px-2">
          <div className="flex flex-col items-start text-xs">
            <p className="text-gray-300">You provide</p>
            <div className="flex items-center gap-1">
              <CoinIcon height={12} width={12} />
              <Counter value={totalSendValue} />
              <div className="h-5 w-5 flex items-center justify-center rounded-full bg-gray-700">
                <p className="text-center text-white text-xs font-bold">{totalSendItemCount}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center">
            <Logo className="text-white" />
            <p className="text-white text-xs font-medium">Start Trade</p>
          </div>

          <div className="flex flex-col items-end text-xs">
            <p className="text-gray-300">You receive</p>
            <div className="flex items-center gap-1">
              <div className="h-5 w-5 flex items-center justify-center rounded-full bg-gray-700">
                <p className="text-center text-white text-xs font-bold">{totalReceiveItemCount}</p>
              </div>
              <Counter isRight value={totalReceiveValue} />
              <CoinIcon height={12} width={12} />
            </div>
          </div>
        </div>
      </button>
    </div>
  );
};

export default memo(MobileTradeButton);
