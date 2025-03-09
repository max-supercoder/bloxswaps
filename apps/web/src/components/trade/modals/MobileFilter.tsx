import { Button, Divider, Modal, ModalContent } from '@heroui/react';
import PriceSelector from '@web/src/components/trade/PriceSelector';
import RarityFilters from '@web/src/components/trade/RarityFilters';
import { DEFAULT_SORT_OPTION, useProductsStore } from '@web/src/stores/products';
import { XIcon } from 'lucide-react';

interface Props {
  onOpen: () => void;
  isDrawerOpened: boolean;
  onClose: () => void;
  isRight?: boolean;
}

export default function MobileFilter({ onOpen, isDrawerOpened, onClose, isRight = false }: Props) {
  const { setFilters } = useProductsStore();

  const handleResetFilters = () => {
    // Reset all filters to their initial state
    setFilters({
      send: {
        rarity: [],
        price: { min: 0, max: 100 },
        searchQuery: '',
        sortBy: DEFAULT_SORT_OPTION,
      },
      receive: {
        rarity: [],
        price: { min: 0, max: 100 },
        searchQuery: '',
        sortBy: DEFAULT_SORT_OPTION,
      },
    });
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
              <p className="text-white text-xs font-bold ">Filter Items</p>
              <Button
                className="h-fit min-w-[46px] bg-dark-red py-1 px-2.5 rounded-md"
                onPress={handleResetFilters}
              >
                <p className="text-white text-[10px] leading-3 font-semibold ">Reset</p>
              </Button>
            </div>
            <Divider className="mt-2.5 w-full border-[#323951]" />
            <PriceSelector highestPrice={100} isRight={isRight} />
            <RarityFilters />
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
}
