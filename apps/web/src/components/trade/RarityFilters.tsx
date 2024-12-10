import { Accordion, AccordionItem } from '@nextui-org/react'
import RarityFilterItem from '@web/src/components/trade/RarityFilterItem'
import React from 'react'

export default function RarityFilters() {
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
      <AccordionItem key="1" aria-label="Rarity" title="Rarity:"
        className=
        'mt-5 rounded-lg !shadow-none'
        classNames={{
          heading: 'font-semibold text-xs leading-4',
          trigger: '!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none',
          indicator: 'data-[open=true]:-rotate-90 transition',
          content:
            'py-0 text-foreground-foreground text-left flex flex-col gap-2.5',
          title: 'text-white text-[14px] font-semibold font-rubik',
          base: 'p-2.5 mt-5 w-full !bg-dark-blue-two !shadow-custom-light rounded-md'
        }}
      >
        <div className="mt-2 5 w-full">
          {filterData.map((item, index) => (
            <RarityFilterItem key={index} name={item.name} count={item.count} isSelected={index % 2 === 0} isLast={index === filterData.length - 1} />
          ))}
        </div>
      </AccordionItem>
    </Accordion >
  )
}
