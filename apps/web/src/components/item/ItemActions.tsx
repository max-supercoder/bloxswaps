import { Button } from '@nextui-org/react';
import { Item } from '@web/src/data/mockData';
import { useProductsStore } from '@web/src/hooks/products';
import { motion } from 'framer-motion';
import { MinusIcon, PlusIcon, TrashIcon } from 'lucide-react';

interface ItemActionsProps {
  item: Item;
  isRight: boolean;
  onIncrease: () => void;
  onDecrease: () => void;
  onRemove: () => void;
}

export default function ItemActions({
  item,
  isRight,
  onIncrease,
  onDecrease,
  onRemove,
}: ItemActionsProps) {
  const { selectedReceiveItems, selectedSendItems } = useProductsStore();
  const selectedItems = isRight ? selectedReceiveItems : selectedSendItems;
  const selectedItem = selectedItems.find((itm) => itm.id === item.id);
  return (
    <>
      <motion.div
        animate={{ opacity: 1, x: 0 }}
        className="absolute top-1/4 left-0 right-0 mx-auto z-20 w-full pointer-events-none"
        exit={{ opacity: 0, x: 20 }}
        initial={{ opacity: 0, x: -20 }}
        transition={{
          type: 'tween',
          duration: 0.2,
          ease: [0.16, 1, 0.3, 1], // custom bezier curve for a nice swoosh effect
        }}
      >
        <div className="flex flex-col w-full items-center justify-center px-5">
          <div className="w-full rounded-md flex items-center justify-between bg-gradient-to-r from-[#191D29] to-[#323A51] outline outline-offset-[0px] outline-[1px] outline-[#323A51] pointer-events-auto h-9">
            <Button
              isIconOnly
              className="w-full h-full min-w-0 pointer-events-auto p-2 rounded-l-md rounded-r-none"
              variant="light"
              onClick={onIncrease}
            >
              <PlusIcon className="h-4 w-4" />
            </Button>
            <motion.p
              animate={{ opacity: 1, y: 0 }}
              className="text-white text-lg font-semibold font-rubik pointer-events-auto px-4 bg-gradient-to-r from-white to-gray-400 text-transparent bg-clip-text"
              initial={{ opacity: 0, y: -5 }}
              transition={{
                duration: 0.15,
                delay: 0.1,
                ease: 'easeOut',
              }}
            >
              {selectedItem?.quantity ?? 0}
            </motion.p>
            <Button
              isIconOnly
              className="w-full h-full min-w-0 pointer-events-auto p-2 rounded-l-none rounded-r-md"
              variant="light"
              onClick={onDecrease}
            >
              <MinusIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </motion.div>
      <motion.div
        animate={{ opacity: 1, y: 0 }}
        className="absolute bottom-0 left-3/4 w-fit z-20 pointer-events-none"
        exit={{ opacity: 0, y: 5 }}
        initial={{ opacity: 0, y: 10 }}
        transition={{
          type: 'tween',
          duration: 0.2,
          ease: [0.16, 1, 0.3, 1],
          delay: 0.05,
        }}
      >
        <div className="flex flex-col items-center justify-center gap-1 w-fit">
          <Button
            className="bg-[#EA384D] p-1.5 rounded-none rounded-tr-md rounded-tl-md h-fit pointer-events-auto min-w-fit"
            onClick={onRemove}
          >
            <TrashIcon className="w-4 object-contain h-4" />
          </Button>
        </div>
      </motion.div>
    </>
  );
}
