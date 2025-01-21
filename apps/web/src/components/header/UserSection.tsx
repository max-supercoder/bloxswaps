'use client';

import { Avatar, Button, Popover, PopoverContent, PopoverTrigger } from '@heroui/react';
import { Link } from '@web/navigation';
import RobloxIcon from '@web/src/components/icons/svgs/roblox.svg';
import { useAuthContext } from '@web/src/hooks/auth';
import { deleteCookie } from 'cookies-next';
import { motion } from 'framer-motion';
import { LogOut } from 'lucide-react';
import Image from 'next/image';
import { useCallback } from 'react';

import Balance from './Balance';

export default function UserSection() {
  const { refreshAuthContext, currentUser, isLoggedIn } = useAuthContext();

  const handleLogout = useCallback(() => {
    deleteCookie('bloxswaps');
    refreshAuthContext();
    window.location.reload();
  }, [refreshAuthContext]);

  return (
    <div className="flex gap-2.5 items-center justify-center w-full lg:w-auto">
      {/* Balance for desktop */}
      {currentUser && isLoggedIn === 1 && (
        <motion.div
          animate={{ opacity: 1, x: 0 }}
          className="hidden lg:block"
          initial={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.3 }}
        >
          <Balance balance={currentUser.balance} />
        </motion.div>
      )}
      {isLoggedIn === 0 && (
        <Link className="w-full" href={`${process.env.NEXT_PUBLIC_API_BASE_URI}/auth/login`}>
          <Button
            aria-label="start-trade"
            className="px-[18px] w-full py-[11px] bg-btn-grad border-[#fa4257] border-1 rounded-md shadow justify-center items-center gap-[9px] inline-flex"
          >
            <Image alt="roblox-logo" height={18} src={RobloxIcon} width={18} />
            <p className="text-white text-sm font-semibold font-rubik">Start Trading</p>
          </Button>
        </Link>
      )}
      {isLoggedIn === -1 && (
        <motion.div
          animate={{ opacity: 1 }}
          className="flex items-center gap-2"
          initial={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="flex items-center gap-2">
            <div className="w-[40px] h-8 rounded bg-gradient-to-r from-gray-700 to-gray-800 animate-pulse" />
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-gray-700 to-gray-800 animate-pulse" />
            <div className="w-24 h-4 rounded bg-gradient-to-r from-gray-700 to-gray-800 animate-pulse" />
          </div>
        </motion.div>
      )}
      {currentUser && (
        <div className="w-full lg:w-fit flex items-center justify-between lg:items-center lg:justify-center">
          <div className="flex items-center justify-center gap-2">
            {currentUser?.avatar && (
              <Avatar className="rounded-full" size="md" src={currentUser.avatar} />
            )}
            {currentUser?.robloxName && (
              <p className="text-white text-[13px] font-semibold font-rubik">
                {currentUser.robloxName}
              </p>
            )}
          </div>
          <Popover placement="bottom">
            <PopoverTrigger>
              <Button isIconOnly aria-label="logout" className="block !min-w-0 w-fit h-fit p-2">
                <LogOut className="w-[16.67px] h-[16.67px]" color="#EA384D" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="bg-gradient-to-bl from-black to-dark backdrop-blur-sm">
              <div className="px-4 py-3">
                <p className="text-sm font-medium text-foreground mb-2">
                  Are you sure you want to logout?
                </p>
                <div className="flex gap-2 justify-end">
                  <Button
                    className="bg-btn-grad border-[#fa4257] border-1"
                    size="sm"
                    onClick={handleLogout}
                  >
                    Logout
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      )}
    </div>
  );
}
