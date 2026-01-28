'use client';

import { Button } from '@heroui/react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import { useAdminStore } from '@web/src/stores/admin';
import { motion } from 'framer-motion';
import { ADMIN_ANIMATION_VARIANTS } from '../../constants';
import UserChip from './UserChip';

interface UserSelectionBarProps {
  onOpenSearch: () => void;
}

export default function UserSelectionBar({ onOpenSearch }: UserSelectionBarProps) {
  const { selectedUser, clearSelectedUser } = useAdminStore();

  return (
    <motion.div
      animate="show"
      className="flex items-center justify-between gap-4 p-4 bg-linear-to-r from-[#0A0A0B] to-[#1A1A1D]/20 border border-[#1A1A1D]/50 rounded-lg mb-6"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.listItem}
    >
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-400">Selected User:</span>
        {selectedUser ? (
          <UserChip isRemovable size="md" user={selectedUser} onRemove={clearSelectedUser} />
        ) : (
          <span className="text-sm text-gray-500 italic">None</span>
        )}
      </div>

      <Button
        className="bg-linear-to-r from-[#EA384D]/10 to-[#D31027]/10 border border-[#EA384D]/30 text-white hover:border-[#EA384D]/50"
        size="sm"
        startContent={<MagnifyingGlassIcon size={16} />}
        variant="bordered"
        onPress={onOpenSearch}
      >
        {selectedUser ? 'Change User' : 'Search User'}
      </Button>
    </motion.div>
  );
}
