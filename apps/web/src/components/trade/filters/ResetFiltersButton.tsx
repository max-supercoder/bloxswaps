import { Button } from "@heroui/react";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";

const ResetFiltersButton = () => {
  const { resetFilters } = useProductFiltersStore();
  const t = useTranslations();

  return (
    <Button
      className="rounded-lg flex justify-center items-center mb-4 w-full bg-white/5 border border-white/8 text-white/60 hover:text-white hover:bg-white/8 transition-all text-xs font-medium tracking-wide"
      onPress={() => resetFilters()}
    >
      <ArrowCounterClockwiseIcon size={13} />
      {t("PAGES.TRADE.COMMON.RESET_FILTERS")}
    </Button>
  );
};

export default ResetFiltersButton;
