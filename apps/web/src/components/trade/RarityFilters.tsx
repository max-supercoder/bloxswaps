import { Accordion, AccordionItem, CheckboxGroup } from '@nextui-org/react';
import RarityFilterItem from '@web/src/components/trade/RarityFilterItem';
import { useState } from 'react';

export default function RarityFilters() {
  const [selected, setSelected] = useState<string[]>([]);
  
  const filterData = [{
    "name": "Unique",
    "count": 25
  },
  {
    "name": "Vintage",
    "count": 37
  },

  {
    "name": "Ancient",
    "count": 346
  },
  {
    "name": "Godly",
    "count": 25
  },
  {
    "name": "Legendary",
    "count": 125
  },
  {
    "name": "Rare",
    "count": 45
  },

  {
    "name": "Uncommon",
    "count": 15
  },
  {
    "name": "Common",
    "count": 140
  },
  ]

  return (
    <Accordion defaultExpandedKeys={["1"]} className='!px-0 bg-transparent'>
      <AccordionItem 
        key="1" 
        aria-label="Rarity" 
        title="Rarity:"
        className='mt-5 rounded-lg !shadow-none'
        classNames={{
          heading: 'font-semibold text-xs leading-4',
          trigger: '!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none',
          indicator: 'data-[open=true]:-rotate-90 transition',
          content: 'py-0 text-foreground-foreground text-left flex flex-col gap-2.5',
          title: 'text-white text-[14px] font-semibold font-rubik',
          base: 'p-2.5 mt-5 w-full !bg-dark-blue-two !shadow-custom-light rounded-md'
        }}
      >
        <div className="mt-2.5 w-full">
          <CheckboxGroup
            value={selected}
            onValueChange={setSelected}
            classNames={{
              base: "w-full",
              wrapper: "flex flex-col gap-0",
            }}
          >
            {filterData.map((item, index) => (
              <RarityFilterItem 
                key={item.name} 
                name={item.name} 
                count={item.count} 
                isLast={index === filterData.length - 1} 
              />
            ))}
          </CheckboxGroup>
        </div>
      </AccordionItem>
    </Accordion>
  )
}
