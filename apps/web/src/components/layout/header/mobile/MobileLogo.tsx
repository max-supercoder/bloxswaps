'use client';

import Logo3D from '@web/public/images/tradeArrows.png';
import { Link as LocaleLink } from '@web/src/i18n/navigation';
import { useAuthStore } from '@web/src/stores/auth';
import Image from 'next/image';

interface MobileLogoProps {
  showSiteName?: boolean;
}

export default function MobileLogo({ showSiteName = true }: MobileLogoProps) {
  const { isAuthenticated } = useAuthStore();
  const linkHref = isAuthenticated ? '/trade' : '/';
  console.log(isAuthenticated, 'isAuthenticated');

  const logoContent = (
    <div className="flex items-center gap-2">
      <div>
        <Image
          alt="BloxSwaps Logo"
          className="object-cover h-full w-full max-w-[30px]"
          priority={isAuthenticated}
          src={Logo3D}
        />
      </div>
      {showSiteName && (
        <div className="text-white font-bold text-xl">
          BLOX<i className="font-semibold">SWAPS</i>
        </div>
      )}
    </div>
  );

  return (
    <LocaleLink className="flex lg:hidden items-center gap-2" href={linkHref}>
      {logoContent}
    </LocaleLink>
  );
}
