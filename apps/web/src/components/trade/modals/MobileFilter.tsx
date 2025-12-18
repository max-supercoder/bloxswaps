import { Button, Divider, Modal, ModalContent } from "@heroui/react";
import { X as XIcon } from "@phosphor-icons/react";
import RarityFilters from "@web/src/components/trade/filters/CheckboxFilters/RarityFilter";
import PriceSelector from "@web/src/components/trade/filters/PriceSelector";
import { DEFAULT_SORT_OPTION, useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import TypeFilter from "../filters/CheckboxFilters/TypeFilter";

interface Props {
  isDrawerOpened: boolean;
  onClose: () => void;
  isRight?: boolean;
}

export default function MobileFilter({ isDrawerOpened, onClose, isRight = false }: Props) {
  const t = useTranslations();
  const { setFilters, receiveHighestPrice, sendHighestPrice, receiveLowestPrice, sendLowestPrice } = useProductFiltersStore();

  const highestPrice = useMemo(() => {
    return isRight ? receiveHighestPrice : sendHighestPrice;
  }, [isRight, receiveHighestPrice, sendHighestPrice]);

  const lowestPrice = useMemo(() => {
    return isRight
      ? receiveLowestPrice
      : sendLowestPrice;
  }, [isRight, receiveLowestPrice, sendLowestPrice]);

  // we have a custom handler for mobile because we need to preserve the non-reset side
  const handleResetFilters = () => {
    // Get current filters to preserve the non-reset side
    const currentFilters = useProductFiltersStore.getState().filters;

    if (isRight) {
      // Only reset receive filters
      setFilters({
        send: currentFilters.send,
        receive: {
          rarity: [],
          type: [],
          price: { min: receiveLowestPrice, max: receiveHighestPrice },
          searchQuery: "",
          sortBy: DEFAULT_SORT_OPTION,
          displayedSearchQuery: "",
        },
      });
    } else {
      // Only reset send filters
      setFilters({
        send: {
          rarity: [],
          type: [],
          price: { min: sendLowestPrice, max: sendHighestPrice },
          searchQuery: "",
          sortBy: DEFAULT_SORT_OPTION,
          displayedSearchQuery: "",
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
            <p className="text-white text-lg font-bold ">{t("PAGES.TRADE.FILTERS.TITLE")}</p>
            <Button
              aria-label={isDrawerOpened ? "Close Menu" : "Open Menu"}
              className="min-w-0 w-fit h-fit p-0"
              onPress={onClose}
            >
              <XIcon className="h-6 w-6" color="#FFFFFF" />
            </Button>
          </div>
          <div className="flex flex-col items-center mt-4  w-full p-4">
            <div className="flex w-full justify-between items-center">
              <p className="text-white text-xs font-bold ">
                {isRight
                  ? t("PAGES.TRADE.FILTERS.FILTER_RECEIVE_ITEMS")
                  : t("PAGES.TRADE.FILTERS.FILTER_SEND_ITEMS")}
              </p>
              <Button
                className="h-fit min-w-[46px] bg-dark-red py-1 px-2.5 rounded-md"
                onPress={handleResetFilters}
              >
                <p className="text-white text-[10px] leading-3 font-semibold ">
                  {t("COMMON.RESET")}
                </p>
              </Button>
            </div>
            <Divider className="mt-2.5 w-full border-[#323951]" />
            <PriceSelector
              highestPrice={highestPrice}
              lowestPrice={lowestPrice}
              isRight={isRight}
            />
            <RarityFilters isRight={isRight} />
            <TypeFilter isRight={isRight} />
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
}
