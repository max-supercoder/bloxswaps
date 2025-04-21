'use client';

import {
  Avatar,
  Button,
  Divider,
  Popover,
  PopoverContent,
  PopoverTrigger,
  useDisclosure,
} from '@heroui/react';
import LoginModal from '@web/src/components/ui/modals/LoginModal';
import { useAuthStore } from '@web/src/stores/auth';
import Decimal from 'decimal.js';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, User } from 'lucide-react';
import { useCallback, useEffect, useMemo } from 'react';
import { SiRoblox } from 'react-icons/si';
import Balance from './Balance';

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: -5 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 300, damping: 24 },
  },
};

export default function UserSection() {
  const { user, isAuthenticated, logout, isLoading, fetchAvatar } = useAuthStore();
  const {
    isOpen: isLoginModalOpen,
    onOpen: openLoginModal,
    onClose: closeLoginModal,
  } = useDisclosure();
  const { isOpen: isLogoutOpen, onOpen: openLogout, onClose: closeLogout } = useDisclosure();
  const { isOpen: isUserMenuOpen, onOpen: openUserMenu, onClose: closeUserMenu } = useDisclosure();

  const showRealUsername = useMemo(() => {
    if (!user) return false;
    return user.robloxUsername && !user.robloxUsername.startsWith('user_');
  }, [user]);

  const handleLogout = useCallback(async () => {
    try {
      await logout();
      closeLogout();
      closeUserMenu();
    } catch (error) {
      // Error handled by auth store
    }
  }, [logout, closeLogout, closeUserMenu]);

  const openRobloxProfile = useCallback(() => {
    if (user?.robloxUserId) {
      window.open(`https://www.roblox.com/users/${user.robloxUserId}/profile`, '_blank');
      closeUserMenu();
    } else {
      window.open('https://www.roblox.com/my/profile', '_blank');
    }
  }, [user?.robloxUserId, closeUserMenu]);

  // Fetch avatar when authenticated and user ID is available
  useEffect(() => {
    if (isAuthenticated && user?.robloxUserId) {
      fetchAvatar();
    }
  }, [isAuthenticated, user?.robloxUserId, fetchAvatar]);

  return (
    <div className="flex items-center h-full">
      <AnimatePresence initial={true} mode="wait">
        {isLoading ? (
          <motion.div
            key="loading"
            animate={{ opacity: 1 }}
            className="flex items-center h-full w-full"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="flex items-center gap-3">
              {/* Balance skeleton - hidden on mobile, visible on lg screens */}
              <motion.div
                animate={{ opacity: 1 }}
                className="hidden lg:block mr-2"
                initial={{ opacity: 0 }}
                transition={{ delay: 0.1, duration: 0.3 }}
              >
                <div className="w-20 h-8 bg-slate-800/60 rounded-md animate-pulse" />
              </motion.div>

              {/* Avatar skeleton */}
              <motion.div
                animate={{ opacity: 1 }}
                className="w-6 h-6 rounded-full bg-slate-800/60 animate-pulse"
                initial={{ opacity: 0 }}
                transition={{ delay: 0.2, duration: 0.3 }}
              />

              {/* Username skeleton */}
              <motion.div
                animate={{ opacity: 1 }}
                className="w-24 h-4 bg-slate-800/60 rounded animate-pulse"
                initial={{ opacity: 0 }}
                transition={{ delay: 0.3, duration: 0.3 }}
              />

              {/* Divider skeleton */}
              <motion.div
                animate={{ opacity: 1 }}
                className="h-4 w-0.5 mx-1.5 bg-slate-800/40"
                initial={{ opacity: 0 }}
                transition={{ delay: 0.4, duration: 0.3 }}
              />

              {/* Logout button skeleton */}
              <motion.div
                animate={{ opacity: 1 }}
                className="w-7 h-7 rounded bg-slate-800/60 animate-pulse"
                initial={{ opacity: 0 }}
                transition={{ delay: 0.5, duration: 0.3 }}
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="content"
            animate={{ opacity: 1 }}
            className="flex items-center h-full w-full"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            {user && isAuthenticated && (
              <motion.div
                animate={{ opacity: 1, x: 0 }}
                className="hidden lg:block mr-2"
                exit={{ opacity: 0, x: -20 }}
                initial={{ opacity: 0, x: 20 }}
                transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              >
                <Balance balance={new Decimal(user.siteBalance || 0).toNumber()} />
              </motion.div>
            )}

            {isAuthenticated ? (
              <motion.div
                animate="visible"
                className="flex items-center h-full"
                initial="hidden"
                variants={containerVariants}
              >
                <Popover
                  classNames={{
                    content:
                      'bg-darkBlue border border-[#fa4257]/20 shadow-xl rounded-xl z-50 overflow-hidden p-2',
                    backdrop: 'bg-black/50',
                  }}
                  isOpen={isUserMenuOpen}
                  motionProps={{
                    variants: {
                      enter: {
                        y: 0,
                        opacity: 1,
                        scale: 1,
                        transition: {
                          duration: 0.2,
                          ease: 'easeOut',
                        },
                      },
                      exit: {
                        y: -5,
                        opacity: 0,
                        scale: 0.97,
                        transition: {
                          duration: 0.15,
                          ease: 'easeIn',
                        },
                      },
                    },
                    initial: 'exit',
                    animate: 'enter',
                    exit: 'exit',
                  }}
                  placement="bottom-end"
                  onOpenChange={(open) => (open ? openUserMenu() : closeUserMenu())}
                >
                  <PopoverTrigger>
                    <motion.div
                      className="flex items-center h-full cursor-pointer hover:opacity-90"
                      variants={itemVariants}
                    >
                      <Avatar
                        alt={user?.robloxUsername || 'User avatar'}
                        className="w-6 h-6 my-auto"
                        fallback={
                          !user?.avatar || user.avatar === '' ? (
                            <div className="w-6 h-6 rounded-full bg-[#1A1D26] flex items-center justify-center">
                              <SiRoblox className="h-4 w-4 text-[#fa4257]" />
                            </div>
                          ) : (
                            <SiRoblox className="h-4 w-4" />
                          )
                        }
                        src={user?.avatar || ''}
                      />
                      {showRealUsername && user?.robloxUsername && (
                        <motion.span
                          animate={{ opacity: 1 }}
                          className="text-white text-sm font-medium"
                          initial={{ opacity: 0 }}
                          transition={{ delay: 0.2 }}
                        >
                          {user.robloxUsername}
                        </motion.span>
                      )}
                      <ChevronDown className="h-4 w-4" />
                    </motion.div>
                  </PopoverTrigger>
                  <PopoverContent>
                    <motion.div
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex flex-col items-center relative z-10 p-1 w-full"
                      initial={{ opacity: 0, scale: 0.95 }}
                      transition={{ type: 'spring', duration: 0.3 }}
                    >
                      <div className="flex items-center justify-start gap-3 pb-2 w-full">
                        <Avatar
                          alt={user?.robloxUsername || 'User avatar'}
                          className="w-10 h-10"
                          fallback={
                            !user?.avatar || user.avatar === '' ? (
                              <div className="w-10 h-10 rounded-full bg-[#1A1D26] flex items-center justify-center">
                                <SiRoblox className="h-5 w-5 text-[#fa4257]" />
                              </div>
                            ) : (
                              <SiRoblox className="h-5 w-5" />
                            )
                          }
                          src={user?.avatar || ''}
                        />
                        <div className="flex flex-col">
                          <p className="text-white text-sm font-semibold">
                            {user?.robloxDisplayName || user?.robloxUsername}
                          </p>
                          <p className="text-slate-400 text-xs">@{user?.robloxUsername}</p>
                        </div>
                      </div>

                      <Divider className="w-full" />

                      <div className="flex flex-col gap-1 mt-1">
                        {/* Profile option */}
                        <Button
                          className="flex items-center justify-start gap-2 text-slate-300 hover:text-white text-xs py-1.5 transition-colors hover:bg-gray-800 w-full"
                          onPress={openRobloxProfile}
                        >
                          <User className="h-3.5 w-3.5" />
                          <span>View Roblox Profile</span>
                        </Button>

                        {/* Logout option */}
                        <Button
                          className="flex items-center justify-start gap-2 text-[#fa4257] hover:text-[#fa4257]/80 text-xs py-1.5 transition-colors hover:bg-gray-800 w-full"
                          onPress={handleLogout}
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>Logout</span>
                        </Button>
                      </div>
                    </motion.div>
                  </PopoverContent>
                </Popover>

                {/* Logout Button with Confirmation */}
                <motion.div variants={itemVariants} />
              </motion.div>
            ) : (
              <motion.div
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                initial={{ opacity: 0, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              >
                <Button
                  aria-label="start-trade"
                  className="px-[18px] w-full py-[11px] bg-btn-grad border-[#fa4257] border-1 rounded-md shadow justify-center items-center gap-[9px] inline-flex"
                  onPress={openLoginModal}
                >
                  <SiRoblox className="h-6 w-6" />
                  <p className="text-white text-sm font-semibold">Start Trading</p>
                </Button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Login Modal */}
      <LoginModal isOpen={isLoginModalOpen} onClose={closeLoginModal} />
    </div>
  );
}
