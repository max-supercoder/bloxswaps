import Pattern from '@web/src/components/icons/Pattern'
import RobloxImport from '@web/src/components/icons/svgs/import.svg'
import clsx from 'clsx'
import Image from 'next/image'
import React from 'react'
interface IImportCard {
  onClick: () => void;
}

export default function ImportCard({ onClick }: IImportCard) {

  return (
    <div className={clsx("w-full h-full min-h-[147.99px] px-2.5 relative py-[15px] overflow-hidden rounded-md border-1 flex-col justify-start items-start flex cursor-pointer z-0 hover:opacity-80 border-bs-red bg-inventory")} onClick={onClick}>
      <div className="absolute top-0 left-0 z-0 w-full h-full" >
        <Pattern className='w-full h-full' color='#D70308' />
      </div>
      <div className="w-full relative z-1 flex flex-col m-auto items-center justify-center gap-2">
        <Image src={RobloxImport} alt='roblox-import' className='w-[18.28px] h-[26.44] object-contain' />
        <p className="text-white text-[11px] leading-3 font-medium font-rubik text-center">Import Inventory</p>
      </div>
    </div>


  )
}
