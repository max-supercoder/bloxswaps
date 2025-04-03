import { Button } from '@heroui/react';
import { InventoryItem } from '@web/src/@types/api.responses';
import { useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import { motion } from 'framer-motion';
import { MinusIcon, PlusIcon, TrashIcon } from 'lucide-react';
import { useMemo } from 'react';

const containerVariants = {
  initial: { opacity: 0, x: -20 },
  animate: {
    opacity: 1,
    x: 0,
    transition: {
      type: 'tween',
      duration: 0.2,
      ease: [0.16, 1, 0.3, 1],
    },
  },
  exit: {
    opacity: 0,
    x: -20,
    transition: {
      type: 'tween',
      duration: 0.2,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

const quantityVariants = {
  initial: { opacity: 0, y: -5 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.15,
      delay: 0.1,
      ease: 'easeOut',
    },
  },
};

const trashButtonVariants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'tween',
      duration: 0.2,
      ease: [0.16, 1, 0.3, 1],
      delay: 0.05,
    },
  },
  exit: { opacity: 0, y: 5 },
};

function QuantityControls({
  quantity,
  onIncrease,
  onDecrease,
  disabled,
}: {
  quantity: number;
  onIncrease: () => void;
  onDecrease: () => void;
  disabled?: boolean;
}) {
  return (
    <div
      className={`w-full max-w-[130px] rounded-md flex items-stretch bg-gradient-to-r from-[#191D29] to-[#323A51] outline outline-offset-[0px] outline-[1px] outline-[#323A51] pointer-events-auto h-8 ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <Button
        isIconOnly
        className="h-full aspect-square pointer-events-auto rounded-l-md rounded-r-none flex items-center justify-center min-w-0"
        isDisabled={disabled}
        variant="light"
        onPress={onDecrease}
      >
        <MinusIcon className="h-4 w-4" />
      </Button>
      <motion.p
        animate="animate"
        className="flex-1 flex items-center justify-center text-white text-sm font-semibold pointer-events-auto px-2 bg-gradient-to-r from-white to-gray-400 text-transparent bg-clip-text"
        initial="initial"
        variants={quantityVariants}
      >
        {quantity}
      </motion.p>
      <Button
        isIconOnly
        className="h-full aspect-square pointer-events-auto rounded-l-none rounded-r-md flex items-center justify-center min-w-0"
        isDisabled={disabled}
        variant="light"
        onPress={onIncrease}
      >
        <PlusIcon className="h-4 w-4" />
      </Button>
    </div>
  );
}

interface ItemActionsProps {
  item: InventoryItem;
  isRight?: boolean;
  onIncrease: () => void;
  onDecrease: () => void;
  onRemove: () => void;
}

function ItemActions({
  item,
  isRight = false,
  onIncrease,
  onDecrease,
  onRemove,
}: ItemActionsProps) {
  const { selectedReceiveItems, selectedSendItems } = useProductsStore();
  const { activeTrade } = useTradeStore();
  const hasActiveTrade = !!activeTrade;

  const selectedItem = useMemo(() => {
    const selectedItems = isRight ? selectedReceiveItems : selectedSendItems;
    return selectedItems.find(
      (itm) => itm.itemDetails.displayName === item.itemDetails.displayName
    );
  }, [isRight, item.itemDetails.displayName, selectedReceiveItems, selectedSendItems]);

  if (!selectedItem) return null;

  return (
    <>
      <motion.div
        animate="animate"
        className="absolute top-[20%] left-0 right-0 z-20 w-full pointer-events-none px-2"
        exit="exit"
        initial="initial"
        variants={containerVariants}
      >
        <div className="flex flex-col w-full items-center justify-center">
          <QuantityControls
            disabled={hasActiveTrade}
            quantity={selectedItem.quantity}
            onDecrease={onDecrease}
            onIncrease={onIncrease}
          />
        </div>
      </motion.div>
      <motion.div
        animate="animate"
        className="absolute bottom-0 right-1 z-20 pointer-events-none"
        exit="exit"
        initial="initial"
        variants={trashButtonVariants}
      >
        <Button
          isIconOnly
          className={`bg-[#EA384D] hover:bg-[#ff3b52] p-1.5 rounded-t-md rounded-b-none pointer-events-auto min-w-0 h-8 w-8 flex items-center justify-center ${hasActiveTrade ? 'opacity-50 cursor-not-allowed' : ''}`}
          isDisabled={hasActiveTrade}
          onPress={onRemove}
        >
          <TrashIcon className="w-4 h-4" />
        </Button>
      </motion.div>
    </>
  );
}

export default ItemActions;
