import { Button, cn } from '@heroui/react';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import Logo from '@web/src/components/ui/icons/Logo';
import { useProductsStore } from '@web/src/stores/products';
import { animate, motion } from 'framer-motion';
import { useEffect, useMemo, useRef } from 'react';

const Counter = function Counter({
  value,
  isRight,
  isItemCount,
}: {
  value: number;
  isRight?: boolean;
  isItemCount?: boolean;
}) {
  const nodeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;

    const animation = animate(Number(node.textContent || 0), value, {
      duration: 0.3,
      onUpdate: (latest) => {
        node.textContent = isItemCount ? latest.toFixed(0) : latest.toFixed(2);
      },
    });

    return () => animation.stop();
  }, [value, isItemCount]);

  return (
    <div ref={nodeRef} className={cn('max-w-[40px] min-w-8', isRight ? 'text-right' : 'text-left')}>
      {isItemCount ? 0 : 0.0}
    </div>
  );
};

interface MobileTradeButtonProps {
  onPress: () => void;
}

const MobileTradeButton: React.FC<MobileTradeButtonProps> = ({ onPress }) => {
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

  const hasItems = selectedSendItems.length > 0 || selectedReceiveItems.length > 0;

  return (
    <div className="flex justify-center items-center bg-transparent p-2 absolute bottom-0 left-0 w-full z-50">
      <Button
        className={cn(
          'mb-2 bg-btn-grad backdrop-blur-sm w-full shadow-md shadow-black/50 rounded-md h-14 overflow-visible relative',
          !hasItems && 'opacity-80'
        )}
        onPress={onPress}
      >
        <div className="flex justify-between items-center w-full h-full font-[inherit] py-1 px-2">
          <div className="flex flex-col items-start text-xs">
            <p className="text-gray-300">You provide</p>
            <div className="flex items-center gap-1">
              <CoinIcon height={12} width={12} />
              <Counter value={totalSendValue} />
              <div className="h-5 w-5 flex items-center justify-center rounded-full bg-gray-700">
                <p className="text-center text-white text-xs font-bold">
                  {selectedSendItems.length}
                </p>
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
                <p className="text-center text-white text-xs font-bold">
                  {selectedReceiveItems.length}
                </p>
              </div>
              <Counter isRight value={totalReceiveValue} />
              <CoinIcon height={12} width={12} />
            </div>
          </div>
        </div>
        <motion.div
          animate={{ opacity: [0, 1, 0] }}
          className="h-full w-full outline-offset-0 outline outline-red-500/50 rounded-md absolute"
          transition={{ duration: 2, repeat: Infinity, repeatType: 'reverse' }}
        />
      </Button>
    </div>
  );
};

export default MobileTradeButton;
