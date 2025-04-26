/* eslint-disable @next/next/no-img-element */
'use client';

import { Button, Chip, cn, useDisclosure } from '@heroui/react';
import HamburgerMenu from '@web/src/components/ui/icons/svgs/menu.svg';
import CodeRedemptionModal from '@web/src/components/ui/modals/CodeRedemptionModal';
import ModalContainer from '@web/src/components/ui/modals/ModalContainer';
import Image from 'next/image';
import { useCallback, useState, type JSX } from 'react';

import { usePathname } from '@web/src/i18n/navigation';
import { useAuthStore } from '@web/src/stores/auth';
import Decimal from 'decimal.js';
import { Sparkles, X } from 'lucide-react';
import Balance from './Balance';
import Logo from './Logo';
import MobileLogo from './mobile/MobileLogo';
import MobileNav from './mobile/MobileNav';
import MobileUserSection from './mobile/MobileUserSection';
import Navigation from './Navigation';
import UserSection from './UserSection';

export default function Header(): JSX.Element {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const pathname = usePathname();
  const {
    isOpen: isCodeModalOpen,
    onOpen: onCodeModalOpen,
    onClose: onCodeModalClose,
  } = useDisclosure();
  const { user, isAuthenticated } = useAuthStore();
  const [code, setCode] = useState('');

  const isTradePage = pathname === '/trade';

  const handleDrawerClose = useCallback(() => {
    onClose();
  }, [onClose]);

  const handleRedeemCode = () => {
    // TODO: Implement code redemption logic here
    console.log('Redeeming code:', code);
    setCode('');
    onCodeModalClose();
  };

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
          <div className="w-full max-md:h-16 p-4 flex lg:space-x-0 items-center mx-auto justify-between gap-2 min-[912px]:px-4 lg:px-5 max-w-full">
            <div className="h-full items-center justify-start gap-[50px] flex">
              <Logo />
              <MobileLogo showSiteName={false} />
              <div className="hidden lg:flex items-center justify-start">
                <Navigation onDrawerClose={handleDrawerClose} />
              </div>
            </div>

            {/* Center balance for mobile view */}
            <div className="flex-1 flex lg:hidden items-center justify-center">
              {isAuthenticated && (
                <Balance balance={new Decimal(user?.siteBalance || 0).toNumber()} />
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden lg:flex items-center gap-2">
                <Chip
                  classNames={{
                    base: 'relative before:absolute before:inset-0 before:p-[1px] before:rounded-full before:bg-gradient-to-b before:from-[#EA384D]/50 before:via-[#EA384D]/25 to-[#EA384D]/15 before:-z-10 after:absolute after:inset-[1px] after:rounded-full after:bg-black/90 after:-z-[5] bg-[#EA384D]/15 text-[#EA384D] hover:before:opacity-75 transition-all p-2 flex items-center justify-center cursor-pointer',
                    content: 'flex items-center justify-center uppercase font-bold text-xs',
                  }}
                  onClick={onCodeModalOpen}
                >
                  <Sparkles className="mr-1 h-4 w-4" />
                  Free Godly
                </Chip>
                {/* <LanguageDropdown /> */}
                <UserSection />
              </div>

              <button
                className="!min-w-0 w-fit h-fit p-0 min-[912px]:hidden block"
                onClick={onOpen}
              >
                <Image
                  alt="mob-menu-icon"
                  className="object-cover min-h-6 min-w-6"
                  src={HamburgerMenu}
                />
              </button>
            </div>
          </div>
        </div>
      </header>

      <ModalContainer
        disableAnimation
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
        <div className="flex w-full justify-between items-center p-4 border-b-1 border-[#161A26] ">
          <MobileLogo />

          <div className="flex items-center justify-center gap-3">
            {isAuthenticated && (
              <Balance balance={new Decimal(user?.siteBalance || 0).toNumber()} />
            )}
            <Button
              isIconOnly
              aria-label="close"
              className="block !min-w-0 w-fit h-fit p-2"
              onPress={onClose}
            >
              <X className="w-[16.67px] h-[16.67px]" />
            </Button>
          </div>
        </div>
        <div className="flex flex-col items-start justify-start gap-3 p-3 lg:hidden">
          <MobileUserSection />
          <MobileNav onDrawerClose={handleDrawerClose} />
          {/* <MobileLanguageDropdown /> */}
        </div>
      </ModalContainer>

      <CodeRedemptionModal
        code={code}
        isOpen={isCodeModalOpen}
        onClose={onCodeModalClose}
        onCodeChange={setCode}
        onSubmit={handleRedeemCode}
      />
    </>
  );
}
