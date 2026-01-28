'use client';

import { useDisclosure } from '@heroui/react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAdminStore } from '@web/src/stores/admin';

import TabNavigation from '../_components/TabNavigation';
import { USER_TAB_ITEMS } from '../_components/constants';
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

  const activeTab = (searchParams.get('tab') as UserTab) || UserTab.BALANCE;

  const handleTabChange = (tab: string) => {
    router.push(`/admin/users?tab=${tab}`);
  };

  return (
    <>
      <UserSelectionBar onOpenSearch={onOpen} />

      <TabNavigation
        ariaLabel="User options"
        disabledKeys={USER_TAB_ITEMS.filter((tab) => tab.disabled).map((tab) => tab.key)}
        selectedKey={activeTab}
        tabs={USER_TAB_ITEMS}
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
