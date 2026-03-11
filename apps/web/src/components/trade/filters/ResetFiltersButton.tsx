import type { TradeRole } from "@bloxswaps/database";
import { Button } from "@heroui/react";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useFavoritesStore } from "@web/src/stores/favorites";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";
import { useCallback } from "react";

const ResetFiltersButton = ({ side = "APP" }: { side?: TradeRole }) => {
  const resetFilters = useProductFiltersStore((state) => state.resetFilters);
  const setShowFavoritesOnly = useFavoritesStore(
    (state) => state.setShowFavoritesOnly,
  );
  const t = useTranslations();

  const handleReset = useCallback(() => {
    resetFilters(side);
    setShowFavoritesOnly(side === "APP" ? "receive" : "send", false);
  }, [resetFilters, setShowFavoritesOnly, side]);

  return (
    <Button
      className="rounded-lg flex justify-center items-center mb-4 w-full bg-white/5 border border-white/8 text-white/60 hover:text-white hover:bg-white/8 transition-all text-xs font-medium tracking-wide"
      onPress={handleReset}
    >
      <ArrowCounterClockwiseIcon size={13} />
      {t("PAGES.TRADE.COMMON.RESET_FILTERS")}
    </Button>
  );
};

export default ResetFiltersButton;
