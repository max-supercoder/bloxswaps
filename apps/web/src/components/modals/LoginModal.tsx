'use client';

import { Avatar, Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@heroui/react';
import { useAuthStore } from '@web/src/stores/auth';
import { motion } from 'framer-motion';
import { ArrowRight, Copy, ExternalLink, LogOut, User, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { SiRoblox } from 'react-icons/si';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Define a type for the multi-step login process
type LoginStep = 'username' | 'verification' | 'confirm-identity';

// Interface for user identity verification
interface UserIdentity {
  username: string;
  displayName?: string;
  avatarUrl?: string;
  userId?: string;
}

export default function LoginModal({ isOpen, onClose }: LoginModalProps) {
  const { getPassphrase, verifyLogin, isLoading, error, passphrase, setIdentity } = useAuthStore();
  const [username, setUsername] = useState('');
  const [step, setStep] = useState<LoginStep>('username');
  const [copiedToClipboard, setCopiedToClipboard] = useState(false);
  const [userIdentity, setUserIdentity] = useState<UserIdentity | null>(null);
  const [fetchingIdentity, setFetchingIdentity] = useState(false);
  const router = useRouter();

  const handleUsernameSubmit = async () => {
    if (!username.trim()) return;
    
    try {
      // Set local loading state to show we're fetching
      setFetchingIdentity(true);
      
      // Fetch the Roblox identity for confirmation
      const identity = await fetchRobloxIdentity(username);
      setUserIdentity(identity);
      
      // Move to identity confirmation step instead of directly to verification
      setStep('confirm-identity');
    } catch (error) {
      console.error('Error fetching identity:', error);
    } finally {
      setFetchingIdentity(false);
    }
  };

  // Fetch user identity from Roblox
  const fetchRobloxIdentity = useCallback(async (username: string) => {
    try {
      const response = await fetch(`/api/roblox/identity?username=${encodeURIComponent(username)}`);
      if (response.ok) {
        const data = await response.json();
        return {
          username: data.username || username,
          displayName: data.displayName || username,
          avatarUrl: data.avatarUrl || '',
          userId: data.userId || ''
        };
      }
    } catch (error) {
      console.error('Error fetching Roblox identity:', error);
    }
    
    // Return default values if API call fails
    return {
      username,
      displayName: username,
      avatarUrl: '',
      userId: ''
    };
  }, []);

  // Once identity is confirmed, proceed to verification step
  const handleConfirmIdentity = async () => {
    if (!userIdentity) return;
    
    try {
      // Get the passphrase now that user confirmed their identity
      await getPassphrase(userIdentity.username);
      
      // Store the confirmed identity for later
      // We'll use it when logging in after verification
      
      // Move to verification step
      setStep('verification');
    } catch (error) {
      console.error('Error getting passphrase:', error);
    }
  };

  const handleVerifyLogin = async () => {
    if (!userIdentity) return;
    
    try {
      // First verify the passphrase on the profile
      const verification = await verifyLogin(userIdentity.username);
      
      if (verification) {
        // Now complete the login with the full identity info
        const success = await setIdentity({
          username: userIdentity.username,
          displayName: userIdentity.displayName,
          userId: userIdentity.userId,
          avatarUrl: userIdentity.avatarUrl
        });

        if (success) {
          // Complete the login process
          onClose();
          // Redirect to trade page after successful login
          router.push('/trade');
        }
      }
    } catch (error) {
      console.error('Error verifying login:', error);
    }
  };

  const openRobloxProfile = () => {
    if (userIdentity?.userId) {
      window.open(`https://www.roblox.com/users/${userIdentity.userId}/profile`, '_blank');
    } else {
      // If we don't have the ID, fall back to the general profile page
      window.open('https://www.roblox.com/my/profile', '_blank');
    }
  };

  const copyPassphraseToClipboard = () => {
    if (passphrase) {
      navigator.clipboard.writeText(passphrase);
      setCopiedToClipboard(true);
      setTimeout(() => setCopiedToClipboard(false), 2000);
    }
  };

  const resetAndClose = () => {
    setStep('username');
    setUsername('');
    setUserIdentity(null);
    onClose();
  };

  // Split passphrase into individual words
  const passphraseWords = passphrase ? passphrase.split(' ') : [];

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={resetAndClose}
      backdrop="blur"
      placement="center"
      hideCloseButton
      isDismissable={false}
      isKeyboardDismissDisabled={true}
      classNames={{
        backdrop: "bg-black/60 backdrop-blur-sm",
        base: "bg-gradient-to-bl from-black to-dark border border-slate-800 shadow-xl",
        body: "p-6",
        header: "border-b border-slate-700",
        footer: "border-t border-slate-700"
      }}
    >
      <ModalContent>
        <ModalHeader className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <SiRoblox className="h-6 w-6 text-[#fa4257]" />
            <span className="text-white font-bold text-lg">Login with Roblox</span>
          </div>
          <Button 
            isIconOnly 
            variant="light" 
            className="text-slate-400 hover:text-white" 
            onPress={resetAndClose}
            aria-label="Close"
          >
            <X size={18} />
          </Button>
        </ModalHeader>
        
        <ModalBody>
          {step === 'username' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-6"
            >
              <p className="text-slate-300 text-sm">
                Enter your Roblox username to continue
              </p>
              
              <div className="flex flex-col gap-2">
                <label htmlFor="roblox-username" className="text-sm font-medium text-slate-300">
                  Roblox Username
                </label>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <SiRoblox className="h-5 w-5" />
                  </div>
                  <input
                    id="roblox-username"
                    type="text"
                    className="w-full bg-black/30 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder:text-slate-500 focus:border-[#fa4257] focus:outline-none focus:ring-1 focus:ring-[#fa4257]"
                    placeholder="Enter your username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="off"
                    autoFocus
                  />
                </div>
              </div>
            </motion.div>
          )}

          {step === 'confirm-identity' && userIdentity && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-6"
            >
              <div className="flex flex-col items-center gap-4">
                <p className="text-slate-300 text-sm text-center">
                  Is this your Roblox account?
                </p>
                
                <div className="flex flex-col items-center gap-4 bg-slate-800/30 p-6 rounded-lg border border-slate-700">
                  {/* User avatar */}
                  <div className="relative">
                    <Avatar
                      src={userIdentity.avatarUrl}
                      alt={userIdentity.displayName || userIdentity.username}
                      className="w-24 h-24 border-4 border-[#fa4257]/20"
                      fallback={
                        <div className="w-24 h-24 rounded-full bg-[#1A1D26] flex items-center justify-center">
                          <SiRoblox className="h-12 w-12 text-[#fa4257]" />
                        </div>
                      }
                    />
                  </div>
                  
                  {/* User info */}
                  <div className="flex flex-col items-center gap-1">
                    <h3 className="text-white font-bold text-lg">{userIdentity.displayName}</h3>
                    <p className="text-slate-400 text-sm">@{userIdentity.username}</p>
                    {userIdentity.userId && (
                      <p className="text-slate-500 text-xs">ID: {userIdentity.userId}</p>
                    )}
                  </div>
                  
                  {/* View profile button */}
                  <Button
                    className="mt-2 bg-transparent border border-slate-700 text-slate-300 hover:bg-slate-800/50"
                    endContent={<User size={14} />}
                    onPress={openRobloxProfile}
                  >
                    View Roblox Profile
                  </Button>
                </div>

                <p className="text-slate-300 text-sm text-center mt-2">
                  Click "Yes, it's me" to continue or "No, try again" to enter a different username.
                </p>
              </div>
            </motion.div>
          )}

          {step === 'verification' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-6"
            >
              <div className="flex flex-col gap-3">
                <p className="text-slate-300 text-sm">
                  To verify your account, please add the following passphrase to your Roblox profile:
                </p>
                
                <div className="relative">
                  <div 
                    className="p-4 bg-slate-800/50 border border-slate-700 rounded-md flex flex-wrap gap-2 cursor-pointer"
                    onClick={copyPassphraseToClipboard}
                  >
                    {passphraseWords.length > 0 ? (
                      passphraseWords.map((word, index) => (
                        <motion.span
                          key={index}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: index * 0.05 }}
                          className="bg-gradient-to-r from-[#fa4257]/30 to-[#fa4257]/10 text-[#fa4257] px-2.5 py-1 rounded-md text-sm font-medium border border-[#fa4257]/20 shadow-sm"
                        >
                          {word}
                        </motion.span>
                      ))
                    ) : (
                      <div className="w-full flex gap-2 flex-wrap">
                        {[...Array(12)].map((_, index) => (
                          <div 
                            key={index}
                            className="h-8 bg-slate-700/30 animate-pulse rounded-md w-16" 
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  
                  <Button
                    isIconOnly
                    variant="light"
                    onPress={copyPassphraseToClipboard}
                    className="absolute -top-2 -right-2 bg-[#fa4257] text-white shadow-md hover:bg-[#fa4257]/90 p-1.5 rounded-full"
                    aria-label="Copy passphrase"
                  >
                    {copiedToClipboard ? (
                      <span className="text-xs font-semibold">✓</span>
                    ) : (
                      <Copy size={14} />
                    )}
                  </Button>
                </div>
              </div>
              
              <div className="flex flex-col gap-3">
                <p className="text-slate-300 text-sm font-medium">
                  Instructions:
                </p>
                <ol className="list-decimal list-inside text-slate-300 text-sm space-y-2 ml-1">
                  <li>Copy the passphrase above</li>
                  <li>Go to your Roblox profile</li>
                  <li>Paste it in your About section</li>
                  <li>Click verify below when complete</li>
                </ol>
                
                <Button
                  className="mt-2 bg-transparent border border-slate-700 text-slate-300 hover:bg-slate-800/50"
                  endContent={<ExternalLink size={14} />}
                  onPress={openRobloxProfile}
                >
                  Open Roblox Profile
                </Button>
              </div>
            </motion.div>
          )}
          
          {error && (
            <p className="text-[#fa4257] text-sm mt-2">{error}</p>
          )}
        </ModalBody>
        
        <ModalFooter>
          {step === 'username' && (
            <Button
              className="bg-btn-grad border-[#fa4257] border-1 text-white font-semibold"
              isLoading={isLoading || fetchingIdentity}
              onPress={handleUsernameSubmit}
              endContent={<ArrowRight size={16} />}
              fullWidth
            >
              Continue
            </Button>
          )}
          
          {step === 'confirm-identity' && (
            <div className="w-full flex flex-col gap-2">
              <Button
                className="bg-btn-grad border-[#fa4257] border-1 text-white font-semibold"
                isLoading={isLoading}
                onPress={handleConfirmIdentity}
                fullWidth
              >
                Yes, it's me
              </Button>
              <Button
                variant="light"
                className="text-slate-300"
                endContent={<LogOut size={14} />}
                onPress={() => {
                  setStep('username');
                  setUserIdentity(null);
                }}
              >
                No, try again
              </Button>
            </div>
          )}

          {step === 'verification' && (
            <div className="w-full flex flex-col gap-2">
              <Button
                className="bg-btn-grad border-[#fa4257] border-1 text-white font-semibold"
                isLoading={isLoading}
                onPress={handleVerifyLogin}
                fullWidth
              >
                Verify Login
              </Button>
              <Button
                variant="light"
                onPress={() => setStep('confirm-identity')}
                className="text-slate-300"
              >
                Go Back
              </Button>
            </div>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
} 