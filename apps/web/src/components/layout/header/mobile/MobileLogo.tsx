'use client';

import Logo3D from '@web/public/images/tradeArrows.png';
import { Link as LocaleLink } from '@web/src/i18n/navigation';
import Image from 'next/image';

interface MobileLogoProps {
  showSiteName?: boolean;
}

export default function MobileLogo({ showSiteName = true }: MobileLogoProps) {
  return (
    <LocaleLink className="flex lg:hidden items-center gap-2" href="/">
      <div className="flex items-center gap-2">
        <div>
          <Image
            priority
            alt="BloxSwaps Logo"
            className="object-cover h-full w-full max-w-[30px]"
            src={Logo3D}
          />
        </div>
        {showSiteName && (
          <div className="text-white font-bold text-xl">
            BLOX<i className="font-semibold">SWAPS</i>
          </div>
        )}
      </div>
    </LocaleLink>
  );
}
