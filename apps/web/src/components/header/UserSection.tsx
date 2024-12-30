'use client';

import { Avatar, Button } from '@nextui-org/react';
import { Link } from '@web/navigation';
import RobloxIcon from '@web/src/components/icons/svgs/roblox.svg';
import { useAuthContext } from '@web/src/hooks/auth';
import { deleteCookie } from 'cookies-next';
import { LogOut } from 'lucide-react';
import Image from 'next/image';
import { useCallback } from 'react';

import Balance from './Balance';

export default function UserSection() {
  const { refreshAuthContext, currentUser, isLoggedIn } = useAuthContext();

  const handleLogout = useCallback(() => {
    deleteCookie('bloxswaps');
    refreshAuthContext!();
    window.location.reload();
  }, [refreshAuthContext]);

  return (
    <div className='flex gap-2.5 items-center justify-center'>
      <Balance balance={currentUser?.balance ?? 2304} />
      {isLoggedIn !== 1 && (
        <Link 
          href={`${process.env.NEXT_PUBLIC_API_BASE_URI}/auth/login`}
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
      )}
      {currentUser && (
        <div className="w-fit flex items-center justify-center gap-6">
          <div className="hidden min-[512px]:flex items-center justify-center gap-2">
            {currentUser?.avatar && (
              <Avatar
                src={currentUser.avatar}
                size='md'
                className='rounded-full'
              />
            )}
            {currentUser?.robloxName && (
              <p className='text-white text-[13px] font-semibold font-rubik'>
                {currentUser.robloxName}
              </p>
            )}
          </div>
          <Button
            aria-label='logout'
            onClick={handleLogout}
            className='hidden min-[512px]:block !min-w-0 w-fit h-fit p-0'
          >
            <LogOut color='#EA384D' className='w-[16.67px] h-[16.67px]' />
          </Button>
        </div>
      )}
    </div>
  );
} 