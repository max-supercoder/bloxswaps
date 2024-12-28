/* eslint-disable @next/next/no-img-element */
'use client';

import { Button, useDisclosure } from '@nextui-org/react';
import { Header as Navigation } from '@web/data/Navigation';
import { Link, Link as LocaleLink, usePathname } from '@web/navigation';
import Balance from '@web/src/components/header/Balance';
import HeaderLink from '@web/src/components/header/HeaderLink';
// import LanguageDropdown from '@web/src/components/header/LanguageDropdown';
import HamburgerMenu from '@web/src/components/icons/svgs/menu.svg';
import RobloxIcon from '@web/src/components/icons/svgs/roblox.svg';
import ModalContainer from '@web/src/components/modal/ModalContainer';
import { useAuthContext } from '@web/src/hooks/auth';
import { joinClasses } from '@web/src/utls/joinClasses';
import { deleteCookie } from 'cookies-next';
import { motion } from 'framer-motion';
import { LogOut, XIcon } from 'lucide-react';
import Image from 'next/image';

const headerVariants = {
  trade: {
    maxWidth: '70%',
    backgroundColor: 'rgba(0, 0, 0, 0)',
  },
  default: {
    maxWidth: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  }
};

export default function Header(): JSX.Element {
  const { refreshAuthContext, currentUser, isLoggedIn } = useAuthContext();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const pathname = usePathname();
  const isTradeRoute = pathname.includes('trade');

  const handleLogout = () => {
    deleteCookie('bloxswaps');
    refreshAuthContext!();
    window.location.reload();
  }

  return (
    <motion.header
      className="w-full fixed top-0 left-0 z-50"
      initial={{ width: '0px' }}
      animate={isTradeRoute ? 'trade' : 'default'}
      variants={headerVariants}
      transition={{
        type: "spring",
        stiffness: 100,
        damping: 30,
        duration: 0.8
      }}
    >
      <div className="h-16 fixed top-0 font-rubik z-40 w-full backdrop-blur-md bg-black/90">

        <div
          className='w-full max-md:h-16 p-4 flex lg:space-x-0 items-center mx-auto justify-between gap-2 min-[912px]:px-4 lg:px-5 max-w-full'
          style={{ transition: 'max-width .2s ease-in-out' }}
        >
          <div className='flex h-full items-center justify-start gap-[50px]'>
            {/* LOGO */}

            <LocaleLink href='/' className='w-[150px] min-[912px]:w-28 h-auto rtl:pr-2'>
              <Image
                src="/svg/Logo.svg"
                priority
                width={110}
                height={26}
                alt='general-site-name'
                className='object-cover h-full w-full'
              />
            </LocaleLink>
            <div
              className="
                hidden h-full items-center gap-9 text-sm font-medium leading-5 tracking-wider text-white min-[912px]:flex"

            >
              {Navigation().map((item: any, index: any) => (
                <motion.div
                  key={index}
                  className={joinClasses('relative h-6 space-x-10', item.icon === null && 'inline-flex md:hidden')}
                  initial={{ x: -50, opacity: 0 }}
                  animate={{
                    x: 0,
                    opacity: 1,
                    transition: { duration: 0.2 * index }
                  }}
                >
                  <HeaderLink item={item} key={index} setIsDrawerOpened={() => {
                    //set
                  }} />
                </motion.div>
              ))}
            </div>
          </div>
          {/* right part of navbar */}
          <div className='flex gap-2.5 items-center justify-center'>
            <Balance balance={currentUser?.balance ?? 2304} />
            {/* <LanguageDropdown /> */}
            {isLoggedIn !== 1 && <Link href={`${process.env.NEXT_PUBLIC_API_BASE_URI}/auth/login`}
              className='min-[786px]:block hidden'
            >
              <Button
                aria-label='start-trade'
                className='px-[18px] py-[11px] bg-btn-grad rounded-md shadow justify-center items-center gap-[9px] inline-flex'
              >
                <Image src={RobloxIcon} width={18} height={18} alt='roblox-logo' />
                <p className='text-white text-sm font-semibold font-rubik'>Start Trading</p>
              </Button>
            </Link>
            }
            {currentUser &&
              <div className="w-fit flex items-center justify-center gap-6">
                <div className="hidden min-[512px]:flex items-center justify-center gap-2">
                  {currentUser.avatar && <img alt="user-avatar" src={currentUser.avatar} className='object-fit h-full w-[30px] rounded-full' />}
                  {currentUser.robloxName && <p className='text-white text-[13px] font-semibold font-rubik'>{currentUser.robloxName}</p>}
                </div>
                <Button
                  aria-label='logout'
                  onClick={handleLogout}
                  className='hidden min-[512px]:block !min-w-0 w-fit h-fit p-0'
                >
                  <LogOut color='#EA384D' className=' w-[16.67px] h-[16.67px]' />
                </Button>
              </div>
            }
            <Button onClick={onOpen} className='!min-w-0 w-fit h-fit p-0 min-[912px]:hidden block'>
              <Image src={HamburgerMenu} className='object-cover min-h-6 min-w-6' alt='mob-menu-icon' />
            </Button>
          </div>

        </div>
      </div>

      {/* mobile modal menu */}
      <ModalContainer isDrawerOpened={isOpen} onOpenChange={onOpen} onClose={onClose} classes='m-auto mt-0 bg-black'>

        <div className='flex w-full justify-between items-center p-4 border-b-1 border-[#161A26]'>
          <LocaleLink href='/' className='w-[150px] rtl:pr-2 flex items-center'>
            <Image
              src="/svg/Logo.svg"
              priority
              width={110}
              height={26}
              alt='general-site-name'
              className='object-cover h-full w-full'
            />
          </LocaleLink>
          <div className="flex items-center justify-center gap-4">
            <Balance balance={currentUser?.balance ?? 2304} />
            <Button
              onClick={onClose}
              aria-label={isOpen ? 'Close Menu' : 'Open Menu'}
              className='min-w-0 w-fit h-fit p-0'>
              <XIcon
                color='#FFFFFF'
                className='h-6 w-6'
              />
            </Button>
          </div>
        </div>
        <div className='flex flex-col gap-4 p-4'>
          {isLoggedIn === 0 && <Link href={`${process.env.NEXT_PUBLIC_API_BASE_URI}/auth/login`} className='pb-4'>
            <Button
              aria-label="sign in via roblox"
              className="w-full py-[16px] bg-btn-grad rounded-md shadow justify-center items-center flex"
              variant='bordered'
            >
              <Image src={RobloxIcon} width={18} height={18} alt='roblox-logo' />
              <div className="text-white text-[13px] leading-4 font-semibold font-rubik">Sign In via Roblox</div>
            </Button>
          </Link>
          }
          {isLoggedIn === 1 && currentUser && (<div className="flex justify-between items-center pb-4">
            <div className="flex items-center justify-center gap-2">
              {currentUser.avatar && <img alt="user-avatar" src={currentUser.avatar} className='object-fit h-full w-[30px] rounded-full' />}
              {currentUser.robloxName && <p className='text-white text-[13px] font-semibold font-rubik'>{currentUser.robloxName}</p>}
            </div>
            <Button
              aria-label='logout'
              onClick={handleLogout}
              className='w-fit h-fit p-0'
            >
              <LogOut color='#EA384D' className=' w-[16.67px] h-[16.67px]' />
            </Button>
          </div>)
          }
          {Navigation().map((item: any, index: any) => (
            <div key={index} className='flex-col min-[912px]:flex-row flex gap-0 min-[912px]:gap-9 items-start min-[912px]:items-center justify-center'>
              <HeaderLink item={item} setIsDrawerOpened={() => {
                //set
              }} />
              {index !== Navigation().length - 1 && <div className='block min-[912px]:hidden mt-4 w-full h-[1px] bg-[#323951]' />}
            </div>
          ))}
          {/* <LanguageDropdown /> */}

        </div>
      </ModalContainer>

    </motion.header>
  );
}
