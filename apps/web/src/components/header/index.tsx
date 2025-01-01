/* eslint-disable @next/next/no-img-element */
'use client';

import { useDisclosure } from '@nextui-org/react';
import HamburgerMenu from '@web/src/components/icons/svgs/menu.svg';
import ModalContainer from '@web/src/components/modal/ModalContainer';
import Image from 'next/image';
import { useCallback } from 'react';

import Logo from './Logo';
import Navigation from './Navigation';
import UserSection from './UserSection';

export default function Header(): JSX.Element {
  const { isOpen, onOpen, onClose } = useDisclosure();

  const handleDrawerClose = useCallback(() => {
    onClose();
  }, [onClose]);

  return (
    <>
      <header
        className="w-full fixed top-0 left-0 z-50"
        style={{
          transition: 'max-width 0.3s ease-in-out',
        }}
      >
        <div
          className="h-16 fixed top-0 font-rubik z-40 w-full flex items-center border-b border-[#EA384D]/10 backdrop-blur-md"
          style={{
            transition: 'background-color 0.3s ease-in-out',
          }}
        >
          <div className="w-full max-md:h-16 p-4 flex lg:space-x-0 items-center mx-auto justify-between gap-2 min-[912px]:px-4 lg:px-5 max-w-full">
            <div className="flex h-full items-center justify-start gap-[50px]">
              <Logo />
              <Navigation onDrawerClose={handleDrawerClose} />
            </div>
            <div className="flex items-center gap-4">
              <UserSection />
              <button
                onClick={onOpen}
                className="!min-w-0 w-fit h-fit p-0 min-[912px]:hidden block"
              >
                <Image
                  src={HamburgerMenu}
                  className="object-cover min-h-6 min-w-6"
                  alt="mob-menu-icon"
                />
              </button>
            </div>
          </div>
        </div>
      </header>

      <ModalContainer
        isDrawerOpened={isOpen}
        onOpenChange={onOpen}
        onClose={onClose}
        classes="m-auto mt-0 bg-black"
      >
        <div className="flex w-full justify-between items-center p-4 border-b-1 border-[#161A26]">
          <Logo />
          <UserSection />
        </div>
        <div className="flex flex-col gap-4 p-4">
          <Navigation onDrawerClose={handleDrawerClose} />
        </div>
      </ModalContainer>
    </>
  );
}
