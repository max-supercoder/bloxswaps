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

  const description = 'description';

  // Hide footer on store and order-confirmation page
  if (pathname.split('/').includes('store') || pathname.split('/').includes('order-confirmation'))
    return null;

  return (
    <footer>
      <div className="text-white/80 relative">
        <div className="layout mx-auto flex h-max w-full max-w-[1400px] flex-col items-center justify-center px-6">
          <div className="flex w-full flex-wrap justify-between gap-[5.6rem] py-16 lg:flex-nowrap">
            {/* Flex container with negative margin to handle child padding */}
            <div className="w-full md:max-w-[380px]">
              <div>
                <Link href="/">
                  <Image alt="bloxswaps" height={56} src="/svg/logo.svg" width={135} />
                </Link>

                <p className="mt-[.625rem] text-base font-medium -tracking-[0.01rem]">
                  {description}
                </p>
              </div>
            </div>

            <div className="flex w-full flex-wrap justify-between gap-4 xl:flex-nowrap 2xl:gap-20">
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
