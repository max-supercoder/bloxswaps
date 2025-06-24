'use client';

import { Autocomplete, AutocompleteItem, Avatar, Card, CardBody } from '@heroui/react';
import { RobloxUser, searchRobloxUsersEnhanced } from '@web/src/lib/api/roblox';
import { motion } from 'framer-motion';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import UserChip from './UserChip';

interface UserSearchProps {
  selectedUser: RobloxUser | null;
  onUserSelect: (user: RobloxUser) => void;
  onUserRemove: () => void;
}

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: 'spring',
      stiffness: 300,
      damping: 24,
    },
  },
  exit: {
    opacity: 0,
    y: -10,
    scale: 0.95,
    transition: {
      duration: 0.2,
    },
  },
};

// Search Roblox users function
const searchRobloxUsers = async (query: string): Promise<RobloxUser[]> => {
  if (!query || query.length < 2) return [];

  try {
    const results = await searchRobloxUsersEnhanced(query, 10);
    return results;
  } catch (error) {
    console.error('Roblox search failed:', error);
    return [];
  }
};

/**
 * UserSearch Component
 *
 * Combined user search component that allows searching for users by:
 * 1. Direct username lookup (finds existing users in database)
 * 2. Roblox API search (finds any Roblox user)
 *
 * Displays selected user as a chip and provides actions for user management.
 */
export default function UserSearch({ selectedUser, onUserSelect, onUserRemove }: UserSearchProps) {
  const [searchResults, setSearchResults] = useState<RobloxUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Debounced search for Roblox users
  const performRobloxSearch = useDebouncedCallback(async (query: string) => {
    if (!query || query.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const results = await searchRobloxUsersEnhanced(query, 10);
      setSearchResults(results);
    } catch (error) {
      console.error('Search failed:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, 300);

  // Input styles
  const inputStyles = {
    base: 'w-full',
    label: 'text-white text-xs font-bold mb-1.5',
    inputWrapper: [
      'bg-[#060607]',
      'border-[#1A1A1D]/50 border-1',
      'data-[hover=true]:border-[#1A1A1D]/80',
      'group-data-[focus=true]:border-accent/70',
      'h-10',
      'rounded-md',
      'shadow-lg',
      'shadow-black/10',
    ],
    input: ['text-white', 'placeholder:text-gray-500/70', 'text-xs', 'border-none', 'text-[16px]'],
    description: 'text-xs text-gray-400 mt-1.5',
    errorMessage: 'text-tiny text-danger mt-1',
  };

  return (
    <motion.div animate="show" className="space-y-6" initial="hidden" variants={containerVariants}>
      {/* Search Interface */}
      <Card className="bg-gradient-to-br from-[#0A0A0B] to-[#1A1A1D]/20 border border-[#1A1A1D]/50 shadow-2xl shadow-black/25">
        <CardBody className="p-6">
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-gradient-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
                <Search className="text-[#EA384D] text-xl" />
              </div>
              <div>
                <h3 className="text-white text-lg font-bold">User Search</h3>
                <p className="text-sm text-gray-400">
                  {selectedUser ? 'Selected User' : 'Search for any user on Roblox'}
                </p>
              </div>
            </div>
          </div>

          {selectedUser ? (
            <motion.div animate="show" exit="exit" initial="hidden" variants={itemVariants}>
              <UserChip isRemovable size="lg" user={selectedUser} onRemove={onUserRemove} />
            </motion.div>
          ) : (
            <>
              {/* Search Input */}
              <Autocomplete
                classNames={{
                  base: 'w-full',
                  listbox: 'bg-[#0A0A0B] border-[#1A1A1D]/50 rounded-lg shadow-2xl',
                  popoverContent: 'bg-[#0A0A0B] border-[#1A1A1D]/50 rounded-lg shadow-2xl',
                }}
                defaultItems={searchResults}
                inputProps={{
                  classNames: inputStyles,
                }}
                isLoading={isSearching}
                items={searchResults}
                label="Search Roblox Users"
                labelPlacement="outside"
                placeholder="Start searching for a user..."
                startContent={<Search className="text-[#EA384D] text-xl" />}
                onInputChange={performRobloxSearch}
                onSelectionChange={(key) => {
                  if (key) {
                    const user = searchResults.find((u) => u.id.toString() === key.toString());
                    if (user) {
                      onUserSelect(user);
                    }
                  }
                }}
              >
                {(item) => (
                  <AutocompleteItem
                    key={item.id}
                    startContent={
                      <Avatar
                        alt={item.name}
                        className="w-8 h-8"
                        src={item.avatarHeadShotUrl || '/images/roblox-placeholder.png'}
                      />
                    }
                    textValue={item.name}
                  >
                    <div className="flex flex-col">
                      <span className="font-bold text-white">{item.name}</span>
                      <span className="text-xs text-gray-400">@{item.displayName}</span>
                    </div>
                  </AutocompleteItem>
                )}
              </Autocomplete>
            </>
          )}
        </CardBody>
      </Card>
    </motion.div>
  );
}
