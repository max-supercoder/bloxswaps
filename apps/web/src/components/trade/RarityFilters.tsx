import { Accordion, AccordionItem, CheckboxGroup } from '@heroui/react';
import RarityFilterItem from '@web/src/components/trade/RarityFilterItem';
import { useProductsStore } from '@web/src/stores/products';
import { useCallback, useEffect, useRef, useState } from 'react';

interface RarityFiltersProps {
  isRight?: boolean;
}

export default function RarityFilters({ isRight = false }: RarityFiltersProps) {
  const [selected, setSelected] = useState<string[]>([]);

  // Reference to prevent circular updates
  const isUpdatingRef = useRef(false);

  // Get filters directly from store when needed
  const getFilters = useCallback(() => {
    const storeState = useProductsStore.getState();
    return isRight ? storeState.filters.receive : storeState.filters.send;
  }, [isRight]);

  // Initialize selected state from store
  useEffect(() => {
    if (isUpdatingRef.current) return;

    const currentFilter = getFilters();
    setSelected(currentFilter.rarity);
  }, [getFilters]);

  const handleRarityChange = useCallback(
    (rarity: string[]) => {
      // Set flag to prevent circular updates
      isUpdatingRef.current = true;

      // Update local state
      setSelected(rarity);

      // Get current filters
      const currentFilters = useProductsStore.getState().filters;

      // Create new filters object that only updates the relevant side
      const newFilters = { ...currentFilters };

      if (isRight) {
        newFilters.receive = {
          ...newFilters.receive,
          rarity: rarity,
        };
      } else {
        newFilters.send = {
          ...newFilters.send,
          rarity: rarity,
        };
      }

      // Update store
      useProductsStore.setState({ filters: newFilters });

      // Reset flag
      setTimeout(() => {
        isUpdatingRef.current = false;
      }, 0);
    },
    [isRight]
  );

  const filterData = [
    {
      name: 'Unique',
      count: 25,
    },
    {
      name: 'Vintage',
      count: 37,
    },

    {
      name: 'Ancient',
      count: 346,
    },
    {
      name: 'Godly',
      count: 25,
    },
    {
      name: 'Legendary',
      count: 125,
    },
    {
      name: 'Rare',
      count: 45,
    },

    {
      name: 'Uncommon',
      count: 15,
    },
    {
      name: 'Common',
      count: 140,
    },
  ];

  return (
    <Accordion className="!px-0 bg-transparent" defaultExpandedKeys={['1']}>
      <AccordionItem
        key="1"
        aria-label="Rarity"
        className="mt-5 rounded-lg !shadow-none"
        classNames={{
          heading: 'font-semibold text-xs leading-4',
          trigger: '!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none',
          indicator: 'data-[open=true]:-rotate-90 transition',
          content: 'py-0 text-foreground-foreground text-left flex flex-col gap-2.5',
          title: 'text-white text-[14px] font-semibold ',
          base: 'p-2.5 mt-5 w-full !bg-dark-blue-two !shadow-custom-light rounded-md',
        }}
        title="Rarity:"
      >
        <div className="mt-2.5 w-full">
          <CheckboxGroup
            classNames={{
              base: 'w-full',
              wrapper: 'flex flex-col gap-0',
            }}
            value={selected}
            onValueChange={handleRarityChange}
          >
            {filterData.map((item, index) => (
              <RarityFilterItem
                key={item.name}
                count={item.count}
                isLast={index === filterData.length - 1}
                name={item.name}
              />
            ))}
          </CheckboxGroup>
        </div>
      </AccordionItem>
    </Accordion>
  );
}
