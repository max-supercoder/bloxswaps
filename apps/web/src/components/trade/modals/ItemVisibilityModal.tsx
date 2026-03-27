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
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        variant="opaque"
      >
        <Modal.Container
          className="flex h-[100dvh] w-full max-w-full justify-center overflow-y-hidden p-2 min-[912px]:hidden"
          placement="bottom"
          size="lg"
        >
          <Modal.Dialog className="relative m-0 border-transparent bg-transparent shadow-none outline-none">
            <div className="w-full overflow-hidden rounded-[14px] border border-white/6 bg-[#0c0f18]">
              <Modal.Header className="flex items-center gap-2.5 border-b border-white/6 px-4 py-4">
                <div className="rounded-[12px] border border-white/6 bg-white/5 p-1.5">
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
                <Modal.CloseTrigger className="ms-auto flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
              </Modal.Header>

              <Modal.Body className="p-0">
                <div className="flex flex-col">
                  {isRight ? (
                    <div className="flex items-center justify-between gap-4 px-4 py-4">
                      <span className="text-sm font-medium text-white/70">
                        {t("PAGES.TRADE.FILTERS.HIDE_OUT_OF_STOCK")}
                      </span>
                      <VisibilitySwitch
                        ariaLabel="Hide out of stock"
                        isSelected={hideOutOfStock}
                        onChange={setHideOutOfStock}
                      />
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4 px-4 py-4">
                      <span className="text-sm font-medium text-white/70">
                        {t("PAGES.TRADE.FILTERS.HIDE_OVERSTOCK")}
                      </span>
                      <VisibilitySwitch
                        ariaLabel="Hide overstock"
                        isSelected={hideOverstock}
                        onChange={setHideOverstock}
                      />
                    </div>
                  )}
                  <div className="mx-4 h-px bg-white/6" />

                  <div className="flex items-start justify-between gap-4 px-4 py-4">
                    <div className="flex flex-1 flex-col gap-1.5">
                      <span className="text-sm font-medium text-white/70">
                        {t("PAGES.TRADE.FILTERS.FAVORITES.SHOW_FAVORITES_ONLY")}
                      </span>
                      <p className="max-w-[18rem] text-[11px] leading-relaxed text-white/30">
                        {t(
                          isRight
                            ? "PAGES.TRADE.FILTERS.FAVORITES.FAVORITES_INFO_DESKTOP"
                            : "PAGES.TRADE.FILTERS.FAVORITES.FAVORITES_INFO",
                        )}
                      </p>
                    </div>
                    <VisibilitySwitch
                      ariaLabel="Show favorites only"
                      isSelected={showFavoritesOnly}
                      onChange={(value) => setShowFavoritesOnly(favSide, value)}
                    />
                  </div>
                </div>
              </Modal.Body>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
