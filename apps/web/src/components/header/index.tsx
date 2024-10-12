'use client';

import { Button } from '@nextui-org/react';
import { Header as Navigation } from '@web/data/Navigation';
import { Link as LocaleLink, usePathname, useRouter } from '@web/navigation';
import HeaderLink from '@web/src/components/header/HeaderLink';
// import BannerIcon from '@web/images/icon/bannerIcon.svg';
// import LogoGlow from '@web/images/backgrounds/logoGlow.svg';
import { joinClasses } from '@web/src/utls/joinClasses';
import { motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export default function Header(): JSX.Element {
  const router = useRouter();
  const path = usePathname();
  const t = useTranslations();
  // const [mounted, setMounted] = useState(false);
  const isLoggedIn = 0;
  const [isDrawerOpened, setIsDrawerOpened] = useState(false);

  const handleToggleNavbar = () => {
    setIsDrawerOpened(s => !s);
  };

  // useEffect(() => {
  //     setMounted(true);
  // }, []);

  return (
    <>
      <div className='h-auto fixed top-0 font-display z-40 w-full backdrop-blur-md bg-red-800/10 border-b-1 border-red-800/50'>

        <div
          className={joinClasses(
            'w-full max-md:h-16 py-3 flex lg:space-x-0 items-center justify-between mx-auto',
            'lg:grid min-[1680px]:grid-cols-3 grid-cols-[1fr_auto_1fr] gap-2 px-2.5 sm:px-4 lg:px-5 max-w-full'
          )}
          style={{ transition: 'max-width .2s ease-in-out' }}
        >
          <div className='flex h-full items-center justify-start gap-1.5 md:gap-4'>
            {/* LOGO */}
            <div>
              <div className='flex'>
                <div className={joinClasses('flex items-center', 'sm:hidden')}>
                  <div
                    onClick={handleToggleNavbar}
                    aria-label='open-menu'
                    className='flex cursor-pointer justify-center items-center w-6 h-6 mr-2.5'
                  >
                    <Menu className='text-white/80' />
                  </div>
                </div>
                <LocaleLink href='/' className='w-[150px] sm:w-28 h-auto rtl:pr-2'>
                  <Image
                    src="/svg/Logo.svg"
                    priority
                    width={110}
                    height={26}
                    alt='general-site-name'
                    className='object-cover h-full w-full'
                  />
                </LocaleLink>
              </div>
            </div>

            {/* DIVIDER */}
            <div className='border-l-1 h-8 border-white-12 hidden 2xl:block' />


            <div
              className="
                hidden h-full items-center gap-4 text-sm font-medium leading-5 tracking-wider text-white sm:flex"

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
                  <HeaderLink item={item} key={index} setIsDrawerOpened={setIsDrawerOpened} />
                </motion.div>
              ))}
            </div>
          </div>


        </div>
      </div>
      <div
        className={joinClasses(
          'fixed bg-brand-mainBackground/40 top-0 z-[100] border-r-1 border-white-12 p-4 duration-300 h-[100dvh] backdrop-blur-lg flex flex-col overflow-hidden',
          isDrawerOpened ? 'w-full max-w-56' : 'hidden'
        )}
      >
        <div className='flex flex-col space-y-4'>
          <div className='flex w-full justify-end'>
            <X
              className='text-white-80 w-[26px] h-[26px] rounded-full border-1 border-white-40 p-1 cursor-pointer'
              onClick={handleToggleNavbar}
              aria-label={isDrawerOpened ? 'Close Menu' : 'Open Menu'}
            />
          </div>
          <div className='flex flex-col'>
            {Navigation().map((item: any, index: any) => (
              <div key={index}>
                <HeaderLink item={item} setIsDrawerOpened={setIsDrawerOpened} />
              </div>
            ))}
          </div>
        </div>
        {isLoggedIn === 0 && (
          <div className=' w-full absolute left-0 bottom-4'>
            <div className='flex gap-2 justify-center items-center w-full flex-col'>
              <div className='w-full flex gap-2 justify-center'>
                <LocaleLink href='/login'>
                  <Button
                    onClick={handleToggleNavbar}
                    aria-label='sign-in'
                    className='px-4 py-2.5 bg-white-12 border-1 border-white border-opacity-10 rounded-md justify-center items-center inline-flex'
                  >
                    <p className='text-white/80 text-sm font-semibold leading-tight'>sign in</p>
                  </Button>
                </LocaleLink>
                <LocaleLink href='/register'>
                  <Button
                    aria-label='register'
                    onClick={handleToggleNavbar}
                    className='px-4 py-2.5 bg-brand-primary rounded-md border-1 border-white border-opacity-25 justify-center items-center gap-2.5 inline-flex'
                  >
                    <div className='text-white/80 text-sm font-semibold leading-tight'>register</div>
                  </Button>
                </LocaleLink>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
