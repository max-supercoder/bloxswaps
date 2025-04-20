'use client';

import FooterItems from '@web/src/components/footer/FooterItems';
import { Link, usePathname } from '@web/src/i18n/navigation';
import { useTranslations } from 'next-intl';
import Image from 'next/image';

// import Logo from '/svg/logo.svg';

// Note: Footer must be client-side rendered as it is in the footer of the page, meaning it will not be re-rendered on navigation if statically generated
export default function Footer() {
  const t = useTranslations();
  const pathname = usePathname();

  const description = 'The ultimate Murder Mystery 2 (MM2) trading platform';

  // Hide footer on store and order-confirmation page
  if (pathname.split('/').includes('trade')) return null;

  return (
    <footer className="border-t border-[#EA384D]/10 bg-[#0F121C]">
      <div className="text-white/80 relative w-full">
        <div className="flex w-full items-center justify-center h-max flex-col layout max-w-[1400px] mx-auto px-6">
          <div className="w-full flex justify-between gap-[5.6rem] py-16 flex-wrap lg:flex-nowrap">
            {/* Flex container with negative margin to handle child padding */}
            <div className="w-full md:max-w-[380px]">
              <div>
                <Link href="/">
                  <Image alt="bloxswaps" height={56} src="/svg/logo.svg" width={135} />
                </Link>
                <p className="mt-[.625rem] text-base -tracking-[0.01rem] font-medium">
                  {description}
                </p>
              </div>
            </div>
            <div className="w-full flex justify-between flex-wrap xl:flex-nowrap gap-4 2xl:gap-20">
              {/* Assuming FooterItems takes up 2 columns on large screens */}
              <FooterItems />
            </div>
          </div>
        </div>
      </div>
      {/* <FooterRibbon /> */}
    </footer>
  );
}
