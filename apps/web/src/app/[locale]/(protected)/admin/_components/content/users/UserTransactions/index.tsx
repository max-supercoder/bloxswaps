'use client';

import { Button, Card, Divider, Spinner } from '@heroui/react';
import { CurrencyCircleDollarIcon } from '@phosphor-icons/react';
import type { InventoryItem } from '@web/src/@types/api.responses';
import { useUserTransactionsQuery } from '@web/src/hooks/admin/useUserTransactionsQuery';
import { getSiteItemsCached } from '@web/src/lib/api/inventory';
import { useAdminStore } from '@web/src/stores/admin';
import { motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';

import { TransactionsTable } from './TransactionsTable';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

export default function UserTransactions() {
  const { selectedUser } = useAdminStore();
  const { data: transactions, isFetching, isFetched, refetch } = useUserTransactionsQuery();
  const [items, setItems] = useState<InventoryItem[]>([]);

  useEffect(() => {
    getSiteItemsCached().then(setItems).catch(console.error);
  }, []);

  const itemsMap = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items]
  );

  const handleFetchTransactions = () => {
    refetch();
  };

  return (
    <motion.div animate="show" className="space-y-6" initial="hidden" variants={containerVariants}>
      <Card className="bg-[#0A0A0B] p-5 border border-[#1A1A1D]/50">
        <div className="mb-4">
          <h3 className="text-white text-sm font-bold mb-1">Transaction History</h3>
          <p className="text-xs text-gray-400">
            View balance transaction history for {selectedUser?.username || 'selected user'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            className="bg-linear-to-r from-[#EA384D] to-[#D31027] rounded-md justify-center items-center flex border-roblox border-1 shadow-lg hover:shadow-[#D31027] transition-all h-10"
            isLoading={isFetching}
            radius="sm"
            variant="shadow"
            onPress={handleFetchTransactions}
          >
            Fetch Transactions
          </Button>
          {transactions && transactions.length > 0 && (
            <span className="text-xs text-gray-400">{transactions.length} transaction(s) found</span>
          )}
        </div>

        <Divider className="my-5 bg-[#1A1A1D]/50" />

        {isFetching ? (
          <div className="flex justify-center items-center py-12">
            <Spinner color="danger" size="lg" />
          </div>
        ) : transactions && transactions.length > 0 ? (
          <TransactionsTable transactions={transactions} itemsMap={itemsMap} />
        ) : isFetched ? (
          <div className="text-center py-14 px-6 bg-[#060607] rounded-md border border-[#1A1A1D]/30">
            <CurrencyCircleDollarIcon className="mx-auto text-gray-500 mb-3" size={32} />
            <p className="text-gray-400 mb-1">No transactions found</p>
            <p className="text-xs text-gray-500">This user has no balance transaction history</p>
          </div>
        ) : (
          <div className="text-center py-14 px-6 bg-[#060607] rounded-md border border-[#1A1A1D]/30">
            <CurrencyCircleDollarIcon className="mx-auto text-gray-500 mb-3" size={32} />
            <p className="text-gray-400 mb-1">
              Click &quot;Fetch Transactions&quot; to load transaction history
            </p>
            <p className="text-xs text-gray-500">Transaction data will appear here</p>
          </div>
        )}
      </Card>
    </motion.div>
  );
}
