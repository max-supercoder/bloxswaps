import { Button, cn } from '@nextui-org/react';
import React from 'react'

interface Props {
  tabs: string[];
  activeTab: number;
  onTabChange: (tab: number) => void;
}

export default function ToggleBar({ tabs, activeTab, onTabChange }: Props) {
  return (
    <div className='h-full w-full bg-inputColor rounded-md'>
      <div className="flex h-full items-center justify-center p-1">
        {tabs.map((tab, index) => (
          <div key={tab} className="h-full w-full cursor-pointer">
            <Button aria-label={tab} className={cn(activeTab === index ? 'bg-primary p-1 rounded-md text-white px-1' : 'text-[#636F9B]', `h-full min-h-7 p-0 py-1 transition duration-500 w-full flex items-center justify-center min-w-[67px]`)}
              onClick={() => {
                onTabChange(index)
              }}
            >
              <p className='text-center text-white text-xs font-medium font-rubik leading-tight'>{tab}</p>
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}
