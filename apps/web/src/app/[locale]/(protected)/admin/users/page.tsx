'use client';

import { Role } from '@bloxswaps/database';
import { useDisclosure } from '@heroui/react';
import { useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAdminStore } from '@web/src/stores/admin';
import { useAuthStore } from '@web/src/stores/auth';

import TabNavigation from '../_components/TabNavigation';
import { USER_TAB_ITEMS } from '../_components/constants';
import { filterByRoles } from '../_components/permissions';
import { UserTab } from '../_components/types';

import BalanceManagement from '../_components/content/users/BalanceManagement';
import NoUserSelected from '../_components/content/users/NoUserSelected';
import UserActions from '../_components/content/users/UserActions';
import UserSearchModal from '../_components/content/users/UserSearchModal';
import UserSelectionBar from '../_components/content/users/UserSelectionBar';

export default function UsersPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isOpen, onOpen, onOpenChange } = useDisclosure();
  const { selectedUser } = useAdminStore();
  const { user } = useAuthStore();
  const userRoles = (user?.roles || []) as Role[];
  const tabs = useMemo(() => filterByRoles(USER_TAB_ITEMS, userRoles), [userRoles]);

  const requestedTab = (searchParams.get('tab') as UserTab) || UserTab.BALANCE;
  const activeTab = tabs.find((tab) => tab.key === requestedTab)?.key || tabs[0]?.key || requestedTab;

  const handleTabChange = (tab: string) => {
    router.push(`/admin/users?tab=${tab}`);
  };

  return (
    <>
      <UserSelectionBar onOpenSearch={onOpen} />

      <TabNavigation
        ariaLabel="User options"
        disabledKeys={tabs.filter((tab) => tab.disabled).map((tab) => tab.key)}
        selectedKey={activeTab}
        tabs={tabs}
        onSelectionChange={handleTabChange}
      />

      {activeTab === UserTab.BALANCE &&
        (selectedUser ? (
          <BalanceManagement />
        ) : (
          <NoUserSelected message="Select a user to manage their balance" onOpenSearch={onOpen} />
        ))}

      {activeTab === UserTab.USER_TRADES &&
        (selectedUser ? (
          <div className="text-center p-8">
            <h3 className="text-lg font-bold text-white">User Trades</h3>
            <p className="text-gray-500">This feature is coming soon.</p>
          </div>
        ) : (
          <NoUserSelected message="Select a user to view their trades" onOpenSearch={onOpen} />
        ))}

      {activeTab === UserTab.ACTIONS &&
        (selectedUser ? (
          <UserActions />
        ) : (
          <NoUserSelected message="Select a user to manage their account" onOpenSearch={onOpen} />
        ))}

      <UserSearchModal isOpen={isOpen} onOpenChange={onOpenChange} />
    </>
  );
}
