import {
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
  Switch,
} from "@heroui/react";
import GearIcon from "@web/src/components/ui/icons/GearIcon";
import { useFavoritesStore } from "@web/src/stores/favorites";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";

interface ItemVisibilityModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  isRight: boolean;
}

export default function ItemVisibilityModal({
  isOpen,
  onOpenChange,
  isRight,
}: ItemVisibilityModalProps) {
  const t = useTranslations();
  const hideOutOfStock = useProductFiltersStore(
    (state) => state.hideOutOfStock,
  );
  const setHideOutOfStock = useProductFiltersStore(
    (state) => state.setHideOutOfStock,
  );
  const hideOverstock = useProductFiltersStore((state) => state.hideOverstock);
  const setHideOverstock = useProductFiltersStore(
    (state) => state.setHideOverstock,
  );
  const favSide = isRight ? "receive" : "send";
  const showFavoritesOnly = useFavoritesStore(
    (state) => state.showFavoritesOnly[favSide],
  );
  const setShowFavoritesOnly = useFavoritesStore(
    (state) => state.setShowFavoritesOnly,
  );

  return (
    <Modal
      backdrop="opaque"
      isOpen={isOpen}
      placement="center"
      size="xs"
      onOpenChange={onOpenChange}
      classNames={{
        base: "bg-[#0c0f18] border border-white/8",
        backdrop: "bg-black/60",
        header: "border-b border-white/5 pb-3",
        body: "py-4",
        closeButton: "text-white/30 hover:text-white/60",
      }}
    >
      <ModalContent>
        <ModalHeader className="flex items-center gap-2.5">
          <div className="p-1.5 bg-white/5 rounded-lg border border-white/6">
            <GearIcon
              size={16}
              color="currentColor"
              strokeWidth={1.5}
              className="text-white/50"
            />
          </div>
          <span className="text-white/80 text-sm font-semibold tracking-wide">
            {t("PAGES.TRADE.FILTERS.FAVORITES.ITEM_VISIBILITY")}
          </span>
        </ModalHeader>
        <ModalBody>
          <div className="flex flex-col gap-4">
            {/* Hide out of stock — right/receive side only */}
            {isRight && (
              <>
                <div className="flex items-center justify-between w-full">
                  <span className="text-[12px] text-white/45 font-medium">
                    {t("PAGES.TRADE.FILTERS.HIDE_OUT_OF_STOCK")}
                  </span>
                  <Switch
                    size="sm"
                    aria-label="Hide out of stock"
                    isSelected={hideOutOfStock}
                    onValueChange={setHideOutOfStock}
                    classNames={{
                      wrapper:
                        "bg-white/10 group-data-[selected=true]:bg-accent",
                    }}
                  />
                </div>
                <div className="h-px bg-white/5" />
              </>
            )}

            {/* Hide overstock — left/send side only */}
            {!isRight && (
              <>
                <div className="flex items-center justify-between w-full">
                  <span className="text-[12px] text-white/45 font-medium">
                    {t("PAGES.TRADE.FILTERS.HIDE_OVERSTOCK")}
                  </span>
                  <Switch
                    size="sm"
                    aria-label="Hide overstock"
                    isSelected={hideOverstock}
                    onValueChange={setHideOverstock}
                    classNames={{
                      wrapper:
                        "bg-white/10 group-data-[selected=true]:bg-accent",
                    }}
                  />
                </div>
                <div className="h-px bg-white/5" />
              </>
            )}

            {/* Show favorites only + description */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between w-full">
                <span className="text-[12px] text-white/45 font-medium">
                  {t("PAGES.TRADE.FILTERS.FAVORITES.SHOW_FAVORITES_ONLY")}
                </span>
                <Switch
                  size="sm"
                  aria-label="Show favorites only"
                  isSelected={showFavoritesOnly}
                  onValueChange={(val) => setShowFavoritesOnly(favSide, val)}
                  classNames={{
                    wrapper: "bg-white/10 group-data-[selected=true]:bg-accent",
                  }}
                />
              </div>
              <p className="text-[10px] text-white/20 leading-relaxed">
                {t(
                  isRight
                    ? "PAGES.TRADE.FILTERS.FAVORITES.FAVORITES_INFO_DESKTOP"
                    : "PAGES.TRADE.FILTERS.FAVORITES.FAVORITES_INFO",
                )}
              </p>
            </div>
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
