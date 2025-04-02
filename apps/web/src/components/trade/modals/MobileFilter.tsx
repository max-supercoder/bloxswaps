import { Button, Divider, Modal, ModalContent } from '@heroui/react';
import PriceSelector from '@web/src/components/trade/PriceSelector';
import RarityFilters from '@web/src/components/trade/RarityFilters';
import { DEFAULT_SORT_OPTION, useProductsStore } from '@web/src/stores/products';
import { XIcon } from 'lucide-react';
import { useMemo } from 'react';

interface Props {
  onOpen: () => void;
  isDrawerOpened: boolean;
  onClose: () => void;
  isRight?: boolean;
}

export default function MobileFilter({ onOpen, isDrawerOpened, onClose, isRight = false }: Props) {
  const { setFilters, allReceiveItems, allSendItems } = useProductsStore();

  // Calculate the highest price based on the items for the relevant side
  const maxPrice = useMemo(() => {
    const items = isRight ? allReceiveItems : allSendItems;

    if (!items || items.length === 0) {
      return 100; // Default if no items
    }

    // Find the highest price
    const highestPrice =
      items.length > 0
        ? items.reduce((max, item) => {
            const price = item.itemDetails.prices[0]?.sellPrice || 0;
            return price > max ? price : max;
          }, 0)
        : 0;

    // Round up to nearest 1 and add a 20% buffer
    return Math.ceil(highestPrice * 1.2);
  }, [isRight, allReceiveItems, allSendItems]);

  const handleResetFilters = () => {
    // Get current filters to preserve the non-reset side
    const currentFilters = useProductsStore.getState().filters;

    if (isRight) {
      // Only reset receive filters
      setFilters({
        send: currentFilters.send,
        receive: {
          rarity: [],
          price: { min: 0, max: maxPrice },
          searchQuery: '',
          sortBy: DEFAULT_SORT_OPTION,
        },
      });
    } else {
      // Only reset send filters
      setFilters({
        send: {
          rarity: [],
          price: { min: 0, max: maxPrice },
          searchQuery: '',
          sortBy: DEFAULT_SORT_OPTION,
        },
        receive: currentFilters.receive,
      });
    }
  };

  return (
    <Modal isOpen={isDrawerOpened} size="full" onClose={onClose}>
      <ModalContent className="border-transparent outline-none">
        <div className=" z-50 bg-dark w-full h-full pb-[48px]">
          <div className="w-full flex justify-between items-center p-4 border-b-1 border-[#161A26]">
            <p className="text-white text-lg font-bold ">Filters</p>
            <Button
              aria-label={isDrawerOpened ? 'Close Menu' : 'Open Menu'}
              className="min-w-0 w-fit h-fit p-0"
              onPress={onClose}
            >
              <XIcon className="h-6 w-6" color="#FFFFFF" />
            </Button>
          </div>
          <div className="flex flex-col items-center mt-4  w-full p-4">
            <div className="flex w-full justify-between items-center">
              <p className="text-white text-xs font-bold ">
                {isRight ? 'Filter Receive Items' : 'Filter Send Items'}
              </p>
              <Button
                className="h-fit min-w-[46px] bg-dark-red py-1 px-2.5 rounded-md"
                onPress={handleResetFilters}
              >
                <p className="text-white text-[10px] leading-3 font-semibold ">Reset</p>
              </Button>
            </div>
            <Divider className="mt-2.5 w-full border-[#323951]" />
            <PriceSelector highestPrice={maxPrice} isRight={isRight} />
            <RarityFilters isRight={isRight} />
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
}
