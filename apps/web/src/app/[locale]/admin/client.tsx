'use client';

import { useRouter } from '@web/src/i18n/navigation';
import { motion } from 'framer-motion';
import { BarChart2, Menu, Settings, User, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';

// Import components
import Sidebar from '@web/src/components/admin/Sidebar';
import BotManagement from '@web/src/components/admin/system/BotManagement';
import TabNavigation from '@web/src/components/admin/TabNavigation';
import RecentTrades from '@web/src/components/admin/trades/RecentTrades';
import UserTrades from '@web/src/components/admin/trades/UserTrades';
import BalanceManagement from '@web/src/components/admin/users/BalanceManagement';
import FindUser from '@web/src/components/admin/users/FindUser';

// Import types
import { Prisma, User as UserType } from '@bloxswaps/database';
import {
  LoadingState,
  MainTab,
  SystemTab,
  TradeTab,
  UserTab,
} from '@web/src/components/admin/types';
import { useAuthStore } from '@web/src/stores/auth';

export type TradeWithItemDetails = Prisma.TradeGetPayload<{
  include: {
    items: {
      include: {
        itemDetails: true;
      };
    };
  };
}>;

export default function AdminClient() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuthStore();
  const router = useRouter();

  // State variables
  const [activeMainTab, setActiveMainTab] = useState<MainTab>(MainTab.TRADES);
  const [activeTradeTab, setActiveTradeTab] = useState<TradeTab>(TradeTab.RECENT);
  const [activeUserTab, setActiveUserTab] = useState<UserTab>(UserTab.FIND);
  const [activeSystemTab, setActiveSystemTab] = useState<SystemTab>(SystemTab.BOT);

  const [recentTrades, setRecentTrades] = useState<TradeWithItemDetails[]>([]);
  const [searchUsername, setSearchUsername] = useState('');
  const [foundUser, setFoundUser] = useState<UserType | null>(null);
  const [userTrades, setUserTrades] = useState<TradeWithItemDetails[]>([]);
  const [userId, setUserId] = useState('');
  const [balanceAmount, setBalanceAmount] = useState('');
  const [tradingEnabled, setTradingEnabled] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const constraintsRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState<LoadingState>({
    recentTrades: false,
    findUser: false,
    userTrades: false,
    addBalance: false,
    subtractBalance: false,
    toggleTrading: false,
    restartBot: false,
  });

  // Close mobile menu when screen size changes
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load recent trades on component mount
  useEffect(() => {
    if (activeMainTab === MainTab.TRADES && activeTradeTab === TradeTab.RECENT) {
      fetchRecentTrades();
    }
  }, [activeMainTab, activeTradeTab]);

  // Auth check with a workaround for hydration issues
  useEffect(() => {
    // Only run client-side to avoid hydration mismatch
    if (typeof window !== 'undefined') {
      // Wait briefly to ensure auth state is loaded
      const timer = setTimeout(() => {
        if (!isAuthenticated || !user?.roles.includes('ADMIN')) {
          router.push('/trade');
        }
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [isAuthenticated, user, router]);

  // Fetch recent site trades
  const fetchRecentTrades = async () => {
    try {
      setIsLoading((prev) => ({ ...prev, recentTrades: true }));
      // Replace with actual API endpoint when available
      // const response = await axios.get('/api/admin/recent-trades');
      // setRecentTrades(response.data.trades);
      toast.success('Recent trades loaded'); // TODO: Add translation key COMMON.RECENT_TRADES_LOADED
    } catch (error) {
      console.error('Failed to fetch recent trades:', error);
      toast.error('Failed to fetch recent trades'); // TODO: Add translation key COMMON.FAILED_TO_FETCH_RECENT_TRADES
    } finally {
      setIsLoading((prev) => ({ ...prev, recentTrades: false }));
    }
  };

  // Find user by username
  const handleFindUser = async () => {
    if (!searchUsername) {
      toast.error('Please enter a username');
      return;
    }

    try {
      setIsLoading((prev) => ({ ...prev, findUser: true }));
      // Replace with actual API endpoint when available
      // const response = await axios.get(`/api/admin/user?username=${searchUsername}`);
      // setFoundUser(response.data.user);
      // setUserId(response.data.user.id);
      toast.success(`User found: ${searchUsername}`);
    } catch (error) {
      console.error('Failed to find user:', error);
      toast.error('User not found');
      setFoundUser(null);
    } finally {
      setIsLoading((prev) => ({ ...prev, findUser: false }));
    }
  };

  // Fetch user trades by user ID
  const fetchUserTrades = async () => {
    if (!userId) {
      toast.error('Please find a user first or enter a user ID');
      return;
    }

    try {
      setIsLoading((prev) => ({ ...prev, userTrades: true }));
      // Replace with actual API endpoint when available
      //const response = await axios.get(`/api/admin/user-trades?userId=${userId}`);
      //setUserTrades(response.data.trades);
      // toast.success(`Found 0 trades for user`);
      // Switch to user trades tab
      setActiveMainTab(MainTab.TRADES);
      setActiveTradeTab(TradeTab.USER);
    } catch (error) {
      console.error('Failed to fetch user trades:', error);
      toast.error('Failed to fetch user trades');
    } finally {
      setIsLoading((prev) => ({ ...prev, userTrades: false }));
    }
  };

  // Add balance to user
  const handleAddBalance = async () => {
    if (!userId) {
      toast.error('Please find a user first or enter a user ID');
      return;
    }

    if (!balanceAmount || isNaN(parseFloat(balanceAmount))) {
      toast.error('Please enter a valid amount');
      return;
    }

    try {
      setIsLoading((prev) => ({ ...prev, addBalance: true }));
      // Replace with actual API endpoint when available
      // await axios.post('/api/admin/adjust-balance', {
      //   userId,
      //   amount: parseFloat(balanceAmount),
      //   operation: 'add',
      // });
      toast.success(`Added ${balanceAmount} to user balance`);

      // Refresh user data if found user exists
      if (foundUser) {
        // const response = await axios.get(`/api/admin/user?username=${foundUser.robloxUsername}`);
        // setFoundUser(response.data.user);
      }
    } catch (error) {
      console.error('Failed to add balance:', error);
      toast.error('Failed to add balance');
    } finally {
      setIsLoading((prev) => ({ ...prev, addBalance: false }));
    }
  };

  // Subtract balance from user
  const handleSubtractBalance = async () => {
    if (!userId) {
      toast.error('Please find a user first or enter a user ID');
      return;
    }

    if (!balanceAmount || isNaN(parseFloat(balanceAmount))) {
      toast.error('Please enter a valid amount');
      return;
    }

    try {
      setIsLoading((prev) => ({ ...prev, subtractBalance: true }));
      // Replace with actual API endpoint when available
      // await axios.post('/api/admin/adjust-balance', {
      //   userId,
      //   amount: parseFloat(balanceAmount),
      //   operation: 'subtract',
      // });
      toast.success(`Subtracted ${balanceAmount} from user balance`);

      // Refresh user data if found user exists
      if (foundUser) {
        //const response = await axios.get(`/api/admin/user?username=${foundUser.robloxUsername}`);
        //setFoundUser(response.data.user);
      }
    } catch (error) {
      console.error('Failed to subtract balance:', error);
      toast.error('Failed to subtract balance');
    } finally {
      setIsLoading((prev) => ({ ...prev, subtractBalance: false }));
    }
  };

  // Toggle trading status
  const handleToggleTrading = async () => {
    try {
      setIsLoading((prev) => ({ ...prev, toggleTrading: true }));
      // Replace with actual API endpoint when available
      // await axios.post('/api/admin/toggle-trading', {
      //   enabled: !tradingEnabled,
      // });
      setTradingEnabled(!tradingEnabled);
      toast.success(`Trading ${!tradingEnabled ? 'enabled' : 'disabled'}`);
    } catch (error) {
      console.error('Failed to toggle trading:', error);
      toast.error('Failed to toggle trading status');
    } finally {
      setIsLoading((prev) => ({ ...prev, toggleTrading: false }));
    }
  };

  // Restart bot
  const handleRestartBot = async () => {
    try {
      setIsLoading((prev) => ({ ...prev, restartBot: true }));
      // Replace with actual API endpoint when available
      // await axios.post('/api/admin/restart-bot');
      toast.success('Bot restart initiated'); // TODO: Add translation key COMMON.BOT_RESTART_INITIATED
    } catch (error) {
      console.error('Failed to restart bot:', error);
      toast.error('Failed to restart bot'); // TODO: Add translation key COMMON.FAILED_TO_RESTART_BOT
    } finally {
      setIsLoading((prev) => ({ ...prev, restartBot: false }));
    }
  };

  // Main sidebar navigation items
  const mainNavItems = [
    {
      key: MainTab.TRADES,
      label: 'Trades', // TODO: Add translation key COMMON.TRADES
      icon: <BarChart2 size={20} />,
    },
    {
      key: MainTab.USERS,
      label: 'Users', // TODO: Add translation key COMMON.USERS
      icon: <User size={20} />,
    },
    {
      key: MainTab.SYSTEM,
      label: 'System', // TODO: Add translation key COMMON.SYSTEM
      icon: <Settings size={20} />,
    },
  ];

  // Trade tab items
  const tradeTabItems = [
    {
      key: TradeTab.RECENT,
      title: 'Recent Trades',
    },
    {
      key: TradeTab.USER,
      title: 'User Trades',
    },
  ];

  // User tab items
  const userTabItems = [
    {
      key: UserTab.FIND,
      title: 'Find User',
    },
    {
      key: UserTab.BALANCE,
      title: 'Balance Management',
    },
  ];

  // Handle mobile tab change
  const handleMobileTabChange = (tab: MainTab) => {
    setActiveMainTab(tab);
    setMobileMenuOpen(false);
  };

  // Get current content based on selected tabs
  const getCurrentContent = () => {
    switch (activeMainTab) {
      case MainTab.TRADES:
        return (
          <>
            <TabNavigation
              ariaLabel="Trade options"
              selectedKey={activeTradeTab}
              tabs={tradeTabItems}
              onSelectionChange={(key) => setActiveTradeTab(key as TradeTab)}
            />

            {activeTradeTab === TradeTab.RECENT ? (
              <RecentTrades
                isLoading={isLoading.recentTrades}
                trades={recentTrades}
                onRefresh={fetchRecentTrades}
              />
            ) : (
              <UserTrades
                foundUser={foundUser}
                isLoading={isLoading.userTrades}
                setUserId={setUserId}
                trades={userTrades}
                userId={userId}
                onFetchTrades={fetchUserTrades}
              />
            )}
          </>
        );
      case MainTab.USERS:
        return (
          <>
            <TabNavigation
              ariaLabel="User options"
              selectedKey={activeUserTab}
              tabs={userTabItems}
              onSelectionChange={(key) => setActiveUserTab(key as UserTab)}
            />

            {activeUserTab === UserTab.FIND ? (
              <FindUser
                foundUser={foundUser}
                isLoading={isLoading.findUser}
                searchUsername={searchUsername}
                setSearchUsername={setSearchUsername}
                onFindUser={handleFindUser}
                onManageBalance={() => {
                  setActiveMainTab(MainTab.USERS);
                  setActiveUserTab(UserTab.BALANCE);
                }}
                onViewTrades={fetchUserTrades}
              />
            ) : (
              <BalanceManagement
                balanceAmount={balanceAmount}
                foundUser={foundUser}
                isLoading={{
                  addBalance: isLoading.addBalance,
                  subtractBalance: isLoading.subtractBalance,
                }}
                setBalanceAmount={setBalanceAmount}
                setUserId={setUserId}
                userId={userId}
                onAddBalance={handleAddBalance}
                onFindUser={() => {
                  setActiveMainTab(MainTab.USERS);
                  setActiveUserTab(UserTab.FIND);
                }}
                onSubtractBalance={handleSubtractBalance}
                onViewUserDetails={() => {
                  setActiveMainTab(MainTab.USERS);
                  setActiveUserTab(UserTab.FIND);
                  if (foundUser) {
                    setSearchUsername(foundUser.robloxUsername);
                    handleFindUser();
                  }
                }}
              />
            )}
          </>
        );
      case MainTab.SYSTEM:
        return (
          <BotManagement
            isLoading={{
              toggleTrading: isLoading.toggleTrading,
              restartBot: isLoading.restartBot,
            }}
            tradingEnabled={tradingEnabled}
            onRestartBot={handleRestartBot}
            onToggleTrading={handleToggleTrading}
          />
        );
      default:
        return null;
    }
  };

  // Define draggable button styles
  const constraintStyles = {
    position: 'fixed',
    bottom: 0,
    right: 0,
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: 50,
  } as const;

  const buttonStyles = {
    width: 60,
    height: 60,
    borderRadius: 30,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    pointerEvents: 'auto',
    position: 'absolute',
    top: '50%',
    right: '0%',
  } as const;

  return (
    !isAuthLoading && (
      <div className="flex flex-col md:flex-row h-screen bg-[#030304] overflow-hidden bg-transparent">
        {/* Floating draggable button */}
        <motion.div
          ref={constraintsRef}
          className="h-3/4 w-screen fixed mt-16 z-10 md:hidden pointer-events-none"
        >
          <motion.div
            drag
            className="bg-btn-grad border-2 border-accent"
            dragConstraints={constraintsRef}
            dragElastic={0.1}
            style={buttonStyles}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X color="#fff" size={24} /> : <Menu color="#fff" size={24} />}
          </motion.div>
        </motion.div>

        {/* Mobile menu overlay */}
        {mobileMenuOpen && (
          <div
            className="md:hidden fixed inset-0 bg-black/50 z-40"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Sidebar - hidden on mobile unless menu is open */}
        <div
          className={`
        ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} 
        md:translate-x-0 fixed md:relative z-40 transition-transform duration-300 ease-in-out
        h-screen bg-[#0A0A0B] border-r border-[#1A1A1D]/30
      `}
        >
          <Sidebar
            activeTab={activeMainTab}
            collapsed={sidebarCollapsed}
            items={mainNavItems}
            onTabChange={(tab) => handleMobileTabChange(tab as MainTab)}
            onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          />
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto h-screen md:h-auto">
          <div className="p-3 md:p-5">
            <div className="mb-4 md:mb-6 bg-[#0A0A0B] p-3 md:p-4 rounded-lg border border-[#1A1A1D]/30">
              <div className="flex items-center">
                <div className="bg-accent/20 p-2 md:p-2.5 rounded-md mr-3 text-accent">
                  {mainNavItems.find((item) => item.key === activeMainTab)?.icon}
                </div>
                <div>
                  <h1 className="text-lg md:text-xl font-bold text-white">
                    {mainNavItems.find((item) => item.key === activeMainTab)?.label}
                  </h1>
                  <p className="text-gray-400 text-xs mt-0.5 md:mt-1">
                    {activeMainTab === MainTab.TRADES &&
                      'Manage and view trade activity on the platform'}
                    {activeMainTab === MainTab.USERS &&
                      'Find users and manage their account details'}
                    {activeMainTab === MainTab.SYSTEM &&
                      'Control bot settings and system operations'}
                  </p>
                </div>
              </div>
            </div>

            {/* Tab content with proper spacing */}
            <div className="space-y-4">{getCurrentContent()}</div>
          </div>
        </div>
      </div>
    )
  );
}
