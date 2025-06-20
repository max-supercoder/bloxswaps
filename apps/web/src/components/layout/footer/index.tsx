import Logo from '@web/public/svg/Logo.svg';
import { Link } from '@web/src/i18n/navigation';
import { getTranslations } from 'next-intl/server';
import Image from 'next/image';
import FooterItems from './FooterItems';

// import Logo from '/svg/logo.svg';

// Note: Footer must be client-side rendered as it is in the footer of the page, meaning it will not be re-rendered on navigation if statically generated
export default async function Footer() {
  const t = await getTranslations('FOOTER');
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative border-t border-accent/20 bg-gradient-to-b from-dark to-black">
      {/* Top decorative gradient line */}
      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-accent/50 to-transparent" />

      <div className="text-white/80 relative w-full">
        <div className="flex w-full items-center justify-center h-max flex-col max-w-[1400px] mx-auto px-6">
          <div className="w-full flex justify-between gap-8 py-16 flex-wrap lg:flex-nowrap">
            {/* Logo and company description */}
            <div className="w-full md:max-w-[340px] space-y-4">
              <div className="group relative overflow-hidden">
                <Link className="inline-block" href="/">
                  <Image
                    priority
                    alt="bloxswaps footer logo"
                    className="w-auto h-auto"
                    height={70}
                    src={Logo}
                    width={170}
                  />
                </Link>
              </div>
              <p className="text-white/60 text-sm leading-relaxed mt-4 max-w-xs">
                {t('COMPANY_DESCRIPTION')}
              </p>
            </div>

            {/* Navigation and social links */}
            <div className="w-full flex justify-between flex-wrap xl:flex-nowrap gap-8 2xl:gap-20">
              <FooterItems />
            </div>
          </div>

          {/* Bottom copyright section with gradient border */}
          <div className="w-full py-6 border-t border-white/10 flex flex-col md:flex-row justify-between items-center text-sm text-white/50">
            <div>
              © {currentYear} BloxSwaps.{' '}
              <Link
                className="hover:text-accent transition-colors duration-200"
                href="/terms-of-service"
                prefetch={false}
              >
                {t('LEGAL_LINKS.TERMS_OF_USER')}
              </Link>
            </div>
            <div className="flex gap-6 mt-4 md:mt-0">
              <Link
                className="hover:text-accent transition-colors duration-200"
                href="/privacy-policy"
                prefetch={false}
              >
                {t('LEGAL_LINKS.PRIVACY_POLICY')}
              </Link>
              <Link
                className="hover:text-accent transition-colors duration-200"
                href="/refund-policy"
                prefetch={false}
              >
                {t('LEGAL_LINKS.REFUND_POLICY')}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Background subtle gradient effect */}
      <div className="absolute inset-0 bg-custom-radial opacity-30 pointer-events-none" />
    </footer>
  );
}
