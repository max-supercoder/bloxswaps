import { Button, cn } from '@heroui/react';
import Logo from '@web/src/components/ui/icons/Logo';
import Coin from '@web/src/components/ui/icons/svgs/coin.svg';
import { useProductsStore } from '@web/src/stores/products';
import Decimal from 'decimal.js';
import { animate, motion } from 'framer-motion';
import Image from 'next/image';
import { useEffect, useRef } from 'react';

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
    <div
      ref={nodeRef}
      className={cn('max-w-[60px] min-w-10', isRight ? 'text-right' : 'text-left')}
    >
      {isItemCount ? 0 : 0.0}
    </div>
  );
};

interface MobileTradeButtonProps {
  onPress: () => void;
}

const MobileTradeButton: React.FC<MobileTradeButtonProps> = ({ onPress }) => {
  const { selectedSendItems, selectedReceiveItems } = useProductsStore();

  const totalSendValue = selectedSendItems.reduce(
    (acc, item) =>
      acc +
      (new Decimal(item.currentPrices.sellPrice || 0).toNumber() || 0) * item.selectedQuantity,
    0
  );
  const totalReceiveValue = selectedReceiveItems.reduce(
    (acc, item) =>
      acc +
      (new Decimal(item.currentPrices.sellPrice || 0).toNumber() || 0) * item.selectedQuantity,
    0
  );

  return (
    <div className="flex justify-center items-center bg-transparent p-2 fixed bottom-0 left-0 w-full z-50">
      <Button
        className="mb-2 bg-btn-grad backdrop-blur-sm w-full shadow-md shadow-black/50 rounded-md h-11 overflow-visible relative"
        onPress={onPress}
      >
        <div className="flex justify-between items-center w-full h-full font-[inherit] py-2">
          <div className="flex flex-col items-start text-xs">
            <p>You will provide</p>
            <div className="flex items-center gap-1">
              <Image alt="coin" className="w-4 h-4" src={Coin} />
              <Counter value={totalSendValue} />
              <div className="h-3 w-3 flex items-center justify-center rounded-full bg-gray-700">
                <p className="text-center text-white text-[10px] font-bold  flex items-center gap-1">
                  {selectedSendItems.length}
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center">
            <Logo className="text-white" />
            <p className="text-white text-xs ">Start Trade</p>
          </div>

          <div className="flex flex-col items-end text-xs">
            <p>You will receive</p>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 flex items-center justify-center rounded-full bg-gray-700">
                <p className="text-center text-white text-[10px] font-bold  flex items-center gap-1">
                  {selectedReceiveItems.length}
                </p>
              </div>
              <Counter isRight value={totalReceiveValue} />
              <Image alt="coin" className="w-4 h-4" src={Coin} />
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
