import { cn } from '@nextui-org/react';
import React, { useState } from 'react'

export default function RarityFilterItem({ name, count, isLast }: { name: string, count: number, isSelected: boolean, isLast?: boolean }) {
  const [isSelected, setIsSelected] = useState(false);
  return (
    <div className="w-full rounded-md">
      <label className={cn("flex justify-between items-center text-xs font-medium cursor-pointer py-2", isSelected ? 'text-white' : 'text-slate-500')} >
        {name}({count})
        <input
          onClick={() => setIsSelected((s) => !s)}
          type="checkbox"
          className="w-2.5 h-2.5 rounded-sm shadow-inner border-red-500 border-1 bg-transparent focus-visible:outline-none focus:bg-red-500 checked:bg-red-500 focus:ring-0 cursor-pointer"
        />
      </label>
      {!isLast && <div className="w-full h-[1px] bg-solid-grad"></div>}
    </div >
  )
}
