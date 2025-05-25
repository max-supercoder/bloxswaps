/* eslint-disable @next/next/no-img-element */
'use client';

import { Button, cn, useDisclosure } from '@heroui/react';
import HamburgerMenu from '@web/src/components/ui/icons/svgs/menu.svg';
import ModalContainer from '@web/src/components/ui/modals/ModalContainer';
import { useDeviceType } from '@web/src/hooks/useIsMobile';
import { usePathname } from '@web/src/i18n/navigation';
import { useAuthStore } from '@web/src/stores/auth';
import Decimal from 'decimal.js';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useCallback } from 'react';
import Balance from './Balance';
import DiscordChip from './DiscordChip';
import Logo from './Logo';
import MobileLogo from './mobile/MobileLogo';
import MobileNav from './mobile/MobileNav';
import MobileUserSection from './mobile/MobileUserSection';
import Navigation from './Navigation';
import UserSection from './UserSection';

export default function Header(): React.ReactNode {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const pathname = usePathname();
  const t = useTranslations();
  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === 'mobile' || deviceType === 'tablet';

  const {
    isOpen: isCodeModalOpen,
    onOpen: onCodeModalOpen,
    onClose: onCodeModalClose,
  } = useDisclosure();
  const { user, isAuthenticated } = useAuthStore();
  // const [code, setCode] = useState('');

  // Check if we're on the trade page
  const isTradePage = pathname.includes('/trade');

  const handleDrawerClose = useCallback(() => {
    onClose();
  }, [onClose]);

  // const handleRedeemCode = () => {
  //   // TODO: Implement code redemption logic here
  //   console.log('Redeeming code:', code);
  //   setCode('');
  //   onCodeModalClose();
  // };

  return (
    <>
      <header
        className="w-full fixed top-0 left-0 z-50"
        style={{
          transition: 'max-width 0.3s ease-in-out',
        }}
      >
        <div
          className={cn(
            'h-16 fixed top-0 z-40 w-full flex items-center backdrop-blur-md',
            !isTradePage && 'border-b border-[#EA384D]/10'
          )}
          style={{
            transition: 'background-color 0.3s ease-in-out',
          }}
        >
          <div className="w-full max-md:h-16 p-4 flex xl:space-x-0 items-center mx-auto justify-between gap-2 lg:px-4 xl:px-5 max-w-full">
            <div className="h-full items-center justify-start gap-[50px] flex">
              {!isMobileOrTablet && <Logo />}
              {isMobileOrTablet && <MobileLogo showSiteName={false} />}
              {!isMobileOrTablet && (
                <div className="flex items-center justify-start">
                  <Navigation onCodeModalOpen={onCodeModalOpen} onDrawerClose={handleDrawerClose} />
                </div>
              )}
            </div>

            {/* Center balance for mobile/tablet view */}
            {isMobileOrTablet && (
              <div className="flex-1 flex items-center justify-center">
                {isAuthenticated && (
                  <Balance balance={new Decimal(user?.siteBalance || 0).toNumber()} />
                )}
              </div>
            )}

            <div className="flex items-center gap-4">
              {!isMobileOrTablet && (
                <div className="flex items-center gap-2">
                  <DiscordChip />
                  {/* <LanguageDropdown /> */}
                  <UserSection />
                </div>
              )}

              {isMobileOrTablet && (
                <button
                  aria-label={t('COMMON.MENU')}
                  className="!min-w-0 w-fit h-fit p-0 block"
                  onClick={onOpen}
                >
                  <Image
                    alt={t('COMMON.MENU')}
                    className="object-cover min-h-6 min-w-6"
                    src={HamburgerMenu}
                  />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile/Tablet Menu */}
      {isMobileOrTablet && (
        <ModalContainer
          backdrop="opaque"
          classNames={{
            base: '!my-0 !mx-0 bg-gradient rounded-t-none rounded-b-2xl bg-gradient-to-b from-black to-black',
            wrapper: 'items-start sm:items-start',
          }}
          hideCloseButton={true}
          isDrawerOpened={isOpen}
          onClose={onClose}
          onOpenChange={onOpen}
        >
          <div className="flex w-full justify-between items-center p-4 border-b-1 border-[#161A26]">
            <MobileLogo />
            <div className="flex items-center justify-center gap-3">
              {isAuthenticated && (
                <Balance balance={new Decimal(user?.siteBalance || 0).toNumber()} />
              )}
              <Button
                isIconOnly
                aria-label={t('COMMON.CLOSE')}
                className="block !min-w-0 w-fit h-fit p-2"
                onPress={onClose}
              >
                <X className="w-[16.67px] h-[16.67px]" />
              </Button>
            </div>
          </div>
          <div className="flex flex-col items-start justify-start gap-3 p-3">
            <MobileUserSection />
            <MobileNav onCodeModalOpen={onCodeModalOpen} onDrawerClose={handleDrawerClose} />
            {/* <MobileLanguageDropdown /> */}
          </div>
        </ModalContainer>
      )}

      {/* <CodeRedemptionModal
        code={code}
        isOpen={isCodeModalOpen}
        onClose={onCodeModalClose}
        onCodeChange={setCode}
        onSubmit={handleRedeemCode}
      /> */}
    </>
  );
}
