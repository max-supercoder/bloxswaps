import { Button, Modal, Separator } from "@heroui/react";
import RarityFilters from "@web/src/components/trade/filters/CheckboxFilters/RarityFilter";
import SeasonFilter from "@web/src/components/trade/filters/CheckboxFilters/SeasonFilter";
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
    <Modal>
      <Modal.Backdrop
        isOpen={isDrawerOpened}
        isDismissable={false}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
      >
        <Modal.Container scroll="inside" size="full">
          <Modal.Dialog className="relative max-h-dvh rounded-none border-transparent bg-dark outline-none">
            <div className="z-50 w-full h-dvh flex flex-col overflow-hidden">
              <div className="w-full flex justify-between items-center p-4 border-b-1 border-[#161A26]">
                <p className="text-white text-lg font-bold ">
                  {t("PAGES.TRADE.FILTERS.TITLE")}
                </p>
                <Modal.CloseTrigger className="static flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/70 transition-colors hover:bg-white/5 hover:text-white" />
              </div>
              <div className="flex flex-col mt-4 w-full p-4 pb-0">
                <div className="flex w-full justify-between items-center">
                  <p className="text-white text-xs font-bold ">
                    {isRight
                      ? t("PAGES.TRADE.FILTERS.FILTER_RECEIVE_ITEMS")
                      : t("PAGES.TRADE.FILTERS.FILTER_SEND_ITEMS")}
                  </p>
                  <Button
                    className="min-w-[46px] rounded-[12px] bg-dark-red px-2.5 py-1"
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
                <Separator className="mt-2.5 w-full border-border" />
              </div>
              <div className="flex-1 overflow-y-auto px-4 pb-4">
                <PriceSelector
                  highestPrice={highestPrice}
                  lowestPrice={lowestPrice}
                  isRight={isRight}
                />
                <RarityFilters isRight={isRight} />
                <SeasonFilter isRight={isRight} />
                <TypeFilter isRight={isRight} />
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
