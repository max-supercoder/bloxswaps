'use client';

import { Avatar, Button, Divider, Popover, PopoverContent, PopoverTrigger, useDisclosure } from '@heroui/react';
import LoginModal from '@web/src/components/modals/LoginModal';
import { useAuthStore } from '@web/src/stores/auth';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, User } from 'lucide-react';
import { useCallback, useEffect, useMemo } from 'react';
import { SiRoblox } from "react-icons/si";

import Balance from './Balance';

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: { 
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: -5 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 }
  }
};

export default function UserSection() {
  const { user, isAuthenticated, logout, isLoading, fetchAvatar } = useAuthStore();
  const { isOpen: isLoginModalOpen, onOpen: openLoginModal, onClose: closeLoginModal } = useDisclosure();
  const { isOpen: isLogoutOpen, onOpen: openLogout, onClose: closeLogout } = useDisclosure();
  const { isOpen: isUserMenuOpen, onOpen: openUserMenu, onClose: closeUserMenu } = useDisclosure();

  // Only show the username if it's different from the ID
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
      <AnimatePresence mode="wait" initial={true}>
        {isLoading ? (
          <motion.div 
            key="loading"
            className="flex items-center h-full w-full"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="flex items-center gap-3">
              {/* Balance skeleton - hidden on mobile, visible on lg screens */}
              <motion.div 
                className="hidden lg:block mr-2" 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1, duration: 0.3 }}
              >
                <div className="w-20 h-8 bg-slate-800/60 rounded-md animate-pulse" />
              </motion.div>
              
              {/* Avatar skeleton */}
              <motion.div 
                className="w-6 h-6 rounded-full bg-slate-800/60 animate-pulse" 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2, duration: 0.3 }}
              />
              
              {/* Username skeleton */}
              <motion.div 
                className="w-24 h-4 bg-slate-800/60 rounded animate-pulse" 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.3 }}
              />
              
              {/* Divider skeleton */}
              <motion.div 
                className="h-4 w-0.5 mx-1.5 bg-slate-800/40" 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4, duration: 0.3 }}
              />
              
              {/* Logout button skeleton */}
              <motion.div 
                className="w-7 h-7 rounded bg-slate-800/60 animate-pulse" 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5, duration: 0.3 }}
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="content"
            className="flex items-center h-full w-full"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            {user && isAuthenticated && (
              <motion.div
                animate={{ opacity: 1, x: 0 }}
                initial={{ opacity: 0, x: 20 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className="hidden lg:block mr-2"
              >
                <Balance balance={0} />
              </motion.div>
            )}
            
            {isAuthenticated ? (
              <motion.div 
                className="flex items-center h-full"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                <Popover 
                  classNames={{
                    content: 'bg-black/10 border border-[#fa4257]/20 shadow-xl rounded-xl z-50 overflow-hidden backdrop-blur-sm p-2'
                  }} 
                  isOpen={isUserMenuOpen} 
                  onOpenChange={(open) => open ? openUserMenu() : closeUserMenu()} 
                  placement='bottom-end'
                >
                  <PopoverTrigger>
                    <motion.div className="flex items-center gap-1.5 h-full cursor-pointer hover:opacity-90" variants={itemVariants}>
                      <Avatar
                        alt={user?.robloxUsername || 'User avatar'}
                        src={user?.avatar || ''}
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
                      />
                      {showRealUsername && user?.robloxUsername && (
                        <motion.span 
                          className="text-white text-sm font-medium"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: 0.2 }}
                        >
                          {user.robloxUsername}
                        </motion.span>
                      )}
                    </motion.div>
                  </PopoverTrigger>
                  <PopoverContent>
                    <motion.div 
                      className="flex flex-col gap-3 relative z-10 px-4 py-3"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: "spring", duration: 0.3 }}
                    >
                      <div className="flex items-center gap-3 pb-2 border-b border-slate-700/30">
                        <Avatar
                          alt={user?.robloxUsername || 'User avatar'}
                          src={user?.avatar || ''}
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
                        />
                        <div className="flex flex-col">
                          <p className="text-white text-sm font-semibold">{user?.robloxDisplayName || user?.robloxUsername}</p>
                          <p className="text-slate-400 text-xs">@{user?.robloxUsername}</p>
                        </div>
                      </div>
                      
                      {/* Profile option */}
                      <button 
                        className="flex items-center gap-2 text-slate-300 hover:text-white text-xs py-1.5 transition-colors" 
                        onClick={openRobloxProfile}
                      >
                        <User className="h-3.5 w-3.5" />
                        <span>View Roblox Profile</span>
                      </button>
                      
                      {/* Logout option */}
                      <button 
                        className="flex items-center gap-2 text-[#fa4257] hover:text-[#fa4257]/80 text-xs py-1.5 transition-colors" 
                        onClick={openLogout}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Logout</span>
                      </button>
                    </motion.div>
                  </PopoverContent>
                </Popover>
                
                <motion.div className="flex items-center h-full px-1.5" variants={itemVariants}>
                  <Divider orientation="vertical" className="h-4" />
                </motion.div>
                
                {/* Logout Button with Confirmation */}
                <motion.div variants={itemVariants}>
                  <Popover 
                    classNames={{
                      content: 'bg-black/10 border border-[#fa4257]/20 shadow-xl rounded-xl z-50 overflow-hidden backdrop-blur-sm p-2'
                    }} 
                    isOpen={isLogoutOpen} 
                    onOpenChange={(open) => open ? openLogout() : closeLogout()} 
                    placement='bottom-end'
                  > 
                    <PopoverTrigger>
                      <Button 
                        variant="ghost" 
                        className="min-w-5 w-7 h-7 p-0 flex items-center justify-center text-white hover:opacity-80"
                      >
                        <LogOut className="h-4 w-4" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent>
                      <motion.div 
                        className="flex flex-col gap-3 relative z-10 px-4 py-3"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ type: "spring", duration: 0.3 }}
                      >
                        <div className="flex items-center gap-2">
                          <LogOut className="h-3.5 w-3.5 text-[#fa4257]" />
                          <p className="text-white text-xs font-medium">Confirm Logout</p>
                        </div>
                        
                        <p className="text-slate-300 text-xs">
                          Are you sure you want to log out?
                        </p>
                        
                        <div className="flex items-center justify-evenly gap-2 mt-0.5">
                          <Button 
                            className="bg-transparent h-auto text-slate-300 text-xs py-1 px-2 font-medium hover:bg-slate-800 hover:text-white rounded-lg ring-1 ring-[#EA384D]/20"
                            onPress={closeLogout}
                          >
                            Cancel
                          </Button>
                          <Button 
                            className="bg-btn-grad hover:opacity-90 text-white text-xs font-medium rounded-lg px-3 py-1 h-auto shadow-sm border-0"
                            onPress={handleLogout}
                          >
                            Logout
                          </Button>
                        </div>
                      </motion.div>
                    </PopoverContent>
                  </Popover>
                </motion.div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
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
