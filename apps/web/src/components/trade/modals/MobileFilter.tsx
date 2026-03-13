import { Button, Divider, Modal, ModalContent } from "@heroui/react";
import { X as XIcon } from "@phosphor-icons/react";
import RarityFilters from "@web/src/components/trade/filters/CheckboxFilters/RarityFilter";
import PriceSelector from "@web/src/components/trade/filters/PriceSelector";
import { useFavoritesStore } from "@web/src/stores/favorites";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import TypeFilter from "../filters/CheckboxFilters/TypeFilter";

interface Props {
  isDrawerOpened: boolean;
  onClose: () => void;
  isRight?: boolean;
}

export default function MobileFilter({
  isDrawerOpened,
  onClose,
  isRight = false,
}: Props) {
  const t = useTranslations();
  const {
    receiveHighestPrice,
    sendHighestPrice,
    receiveLowestPrice,
    sendLowestPrice,
    resetFilters,
  } = useProductFiltersStore();
  const setShowFavoritesOnly = useFavoritesStore(
    (state) => state.setShowFavoritesOnly,
  );

  const highestPrice = useMemo(() => {
    return isRight ? receiveHighestPrice : sendHighestPrice;
  }, [isRight, receiveHighestPrice, sendHighestPrice]);

  const lowestPrice = useMemo(() => {
    return isRight ? receiveLowestPrice : sendLowestPrice;
  }, [isRight, receiveLowestPrice, sendLowestPrice]);

  return (
    <Modal
      isDismissable={false}
      isOpen={isDrawerOpened}
      scrollBehavior="inside"
      size="full"
      onClose={onClose}
    >
      <ModalContent className="border-transparent outline-none max-h-dvh!">
        <div className="z-50 bg-dark w-full h-dvh flex flex-col overflow-hidden">
          <div className="w-full flex justify-between items-center p-4 border-b-1 border-[#161A26]">
            <p className="text-white text-lg font-bold ">
              {t("PAGES.TRADE.FILTERS.TITLE")}
            </p>
            <Button
              aria-label={isDrawerOpened ? "Close Menu" : "Open Menu"}
              className="min-w-0 w-fit h-fit p-0"
              onPress={onClose}
            >
              <XIcon className="h-6 w-6" color="#FFFFFF" />
            </Button>
          </div>
          <div className="flex flex-col mt-4 w-full p-4 pb-0">
            <div className="flex w-full justify-between items-center">
              <p className="text-white text-xs font-bold ">
                {isRight
                  ? t("PAGES.TRADE.FILTERS.FILTER_RECEIVE_ITEMS")
                  : t("PAGES.TRADE.FILTERS.FILTER_SEND_ITEMS")}
              </p>
              <Button
                className="h-fit min-w-[46px] bg-dark-red py-1 px-2.5 rounded-md"
                onPress={() => {
                  const side = isRight ? "APP" : "USER";
                  resetFilters(side);
                  setShowFavoritesOnly(isRight ? "receive" : "send", false);
                }}
              >
                <p className="text-white text-[10px] leading-3 font-semibold ">
                  {t("COMMON.RESET")}
                </p>
              </Button>
            </div>
            <Divider className="mt-2.5 w-full border-[#323951]" />
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-4">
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
