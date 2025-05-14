'use client';

import { BarChart2, Settings, User } from 'lucide-react';
import { useEffect, useState } from 'react';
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
  const [isLoading, setIsLoading] = useState<LoadingState>({
    recentTrades: false,
    findUser: false,
    userTrades: false,
    addBalance: false,
    subtractBalance: false,
    toggleTrading: false,
    restartBot: false,
  });

  // Load recent trades on component mount
  useEffect(() => {
    if (activeMainTab === MainTab.TRADES && activeTradeTab === TradeTab.RECENT) {
      fetchRecentTrades();
    }
  }, [activeMainTab, activeTradeTab]);

  // Fetch recent site trades
  const fetchRecentTrades = async () => {
    try {
      setIsLoading((prev) => ({ ...prev, recentTrades: true }));
      // Replace with actual API endpoint when available
      // const response = await axios.get('/api/admin/recent-trades');
      // setRecentTrades(response.data.trades);
      toast.success('Recent trades loaded');
    } catch (error) {
      console.error('Failed to fetch recent trades:', error);
      toast.error('Failed to fetch recent trades');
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
      toast.success('Bot restart initiated');
    } catch (error) {
      console.error('Failed to restart bot:', error);
      toast.error('Failed to restart bot');
    } finally {
      setIsLoading((prev) => ({ ...prev, restartBot: false }));
    }
  };

  // Main sidebar navigation items
  const mainNavItems = [
    {
      key: MainTab.TRADES,
      label: 'Trades',
      icon: <BarChart2 size={20} />,
    },
    {
      key: MainTab.USERS,
      label: 'Users',
      icon: <User size={20} />,
    },
    {
      key: MainTab.SYSTEM,
      label: 'System',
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

  return (
    <div className="flex flex-col md:flex-row h-screen bg-[#030304] overflow-hidden">
      {/* Sidebar */}
      <Sidebar
        activeTab={activeMainTab}
        collapsed={sidebarCollapsed}
        items={mainNavItems}
        onTabChange={(tab) => setActiveMainTab(tab as MainTab)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main content */}
      <div className="flex-1 overflow-auto h-[100vh] md:h-auto">
        <div className="p-3 md:p-5">
          <div className="mb-6 bg-[#0A0A0B] p-4 rounded-lg border border-[#1A1A1D]/30">
            <div className="flex items-center">
              <div className="bg-accent/20 p-2.5 rounded-md mr-3 text-accent">
                {mainNavItems.find((item) => item.key === activeMainTab)?.icon}
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">
                  {mainNavItems.find((item) => item.key === activeMainTab)?.label}
                </h1>
                <p className="text-gray-400 text-xs mt-1">
                  {activeMainTab === MainTab.TRADES &&
                    'Manage and view trade activity on the platform'}
                  {activeMainTab === MainTab.USERS && 'Find users and manage their account details'}
                  {activeMainTab === MainTab.SYSTEM && 'Control bot settings and system operations'}
                </p>
              </div>
            </div>
          </div>

          {/* Tab content */}
          <div>{getCurrentContent()}</div>
        </div>
      </div>
    </div>
  );
}
