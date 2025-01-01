import Coin from '@web/src/components/icons/svgs/coin.svg';
import Image from 'next/image';
import React from 'react';
export default function Balance({ balance }: { balance: number }) {
  return (
    <div className="relative h-10 p-[11px] bg-yellow-shine shadow-custom rounded-md transition-all duration-500 ease-in-out justify-center items-center gap-1.5 flex">
      <Image className="w-[18px] h-[18px]" src={Coin} alt="coin" />
      <p className="text-white text-sm font-semibold font-rubik">{balance}</p>
    </div>
  );
}
