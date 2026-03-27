import { Modal, Switch } from "@heroui/react";
import GearIcon from "@web/src/components/ui/icons/GearIcon";
import { useFavoritesStore } from "@web/src/stores/favorites";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";

interface ItemVisibilityModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  isRight: boolean;
}

function VisibilitySwitch({
  ariaLabel,
  isSelected,
  onChange,
}: {
  ariaLabel: string;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
}) {
  return (
    <Switch
      aria-label={ariaLabel}
      isSelected={isSelected}
      size="sm"
      onChange={onChange}
    >
      {({ isSelected }) => (
        <Switch.Control
          className={`border border-white/10 bg-white/10 transition-colors ${
            isSelected
              ? "border-accent/35 bg-accent shadow-[0_0_0_1px_rgba(234,56,77,0.12)]"
              : ""
          }`}
        >
          <Switch.Thumb className="bg-white shadow-md" />
        </Switch.Control>
      )}
    </Switch>
  );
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
    <Modal>
      <Modal.Backdrop
        className="bg-black/60"
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        variant="opaque"
      >
        <Modal.Container placement="center" size="xs">
          <Modal.Dialog className="my-auto overflow-hidden rounded-[14px] border border-white/8 bg-[#0c0f18]">
            <Modal.CloseTrigger className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-white/30 transition-colors hover:text-white/60" />
            <Modal.Header className="flex items-center gap-2.5 border-b border-white/5 px-5 pb-3 pt-4">
              <div className="rounded-lg border border-white/6 bg-white/5 p-1.5">
                <GearIcon
                  className="text-white/50"
                  color="currentColor"
                  size={16}
                  strokeWidth={1.5}
                />
              </div>
              <Modal.Heading className="text-sm font-semibold tracking-wide text-white/80">
                {t("PAGES.TRADE.FILTERS.FAVORITES.ITEM_VISIBILITY")}
              </Modal.Heading>
            </Modal.Header>

            <Modal.Body className="px-5 py-4">
              <div className="flex flex-col gap-4">
                {isRight ? (
                  <>
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs font-medium text-white/45">
                        {t("PAGES.TRADE.FILTERS.HIDE_OUT_OF_STOCK")}
                      </span>
                      <VisibilitySwitch
                        ariaLabel="Hide out of stock"
                        isSelected={hideOutOfStock}
                        onChange={setHideOutOfStock}
                      />
                    </div>
                    <div className="h-px bg-white/5" />
                  </>
                ) : (
                  <>
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs font-medium text-white/45">
                        {t("PAGES.TRADE.FILTERS.HIDE_OVERSTOCK")}
                      </span>
                      <VisibilitySwitch
                        ariaLabel="Hide overstock"
                        isSelected={hideOverstock}
                        onChange={setHideOverstock}
                      />
                    </div>
                    <div className="h-px bg-white/5" />
                  </>
                )}

                <div className="flex flex-col gap-1.5">
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-medium text-white/45">
                      {t("PAGES.TRADE.FILTERS.FAVORITES.SHOW_FAVORITES_ONLY")}
                    </span>
                    <VisibilitySwitch
                      ariaLabel="Show favorites only"
                      isSelected={showFavoritesOnly}
                      onChange={(value) => setShowFavoritesOnly(favSide, value)}
                    />
                  </div>
                  <p className="text-[10px] leading-relaxed text-white/20">
                    {t(
                      isRight
                        ? "PAGES.TRADE.FILTERS.FAVORITES.FAVORITES_INFO_DESKTOP"
                        : "PAGES.TRADE.FILTERS.FAVORITES.FAVORITES_INFO",
                    )}
                  </p>
                </div>
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
