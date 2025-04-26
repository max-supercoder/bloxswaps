import { Button } from '@heroui/react';
import { useProductsStore } from '@web/src/stores/products';
import { RefreshCcw } from 'lucide-react';

const ResetFiltersButton = () => {
  const { resetFilters } = useProductsStore();

  return (
    <Button
      className="rounded-md flex justify-center items-center mb-4 w-full bg-gray-900"
      onPress={() => resetFilters()}
    >
      <RefreshCcw size={14} />
      Reset Filters
    </Button>
  );
};

export default ResetFiltersButton;
