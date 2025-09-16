import { Button } from '@heroui/react';
import { useProductFiltersStore } from '@web/src/stores/productFilters';
import { RefreshCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';

const ResetFiltersButton = () => {
  const { resetFilters } = useProductFiltersStore();
  const t = useTranslations();

  return (
    <Button
      className="rounded-md flex justify-center items-center mb-4 w-full bg-gray-900"
      onPress={() => resetFilters()}
    >
      <RefreshCcw size={14} />
      {t('PAGES.TRADE.COMMON.RESET_FILTERS')}
    </Button>
  );
};

export default ResetFiltersButton;
