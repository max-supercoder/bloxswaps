"use client";

import { Autocomplete, AutocompleteItem, Avatar, Card, CardBody, Spinner } from "@heroui/react";
import { MagnifyingGlassIcon, SmileyXEyesIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import UserChip from "./UserChip";

interface UserSearchProps {
  selectedUser: AdminSearchResultRobloxUser | null;
  onUserSelect: (user: AdminSearchResultRobloxUser) => void;
  onUserRemove: () => void;
}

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
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Debounce the search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // TanStack Query for Roblox user search
  const { data: searchResults = [], isFetching: isSearching } = useQuery({
    queryKey: ["robloxUserSearch", debouncedQuery],
    queryFn: async () => {
      const response = await fetch(
        `/api/roblox/identity?username=${encodeURIComponent(debouncedQuery)}`,
      );
      const data = await response.json();
      return [data] as AdminSearchResultRobloxUser[];
    },
    enabled: debouncedQuery.length >= 2,
    staleTime: 30 * 1000,
  });

  // Input styles
  const inputStyles = {
    base: "w-full",
    label: "text-white text-xs font-bold mb-1.5",
    inputWrapper: [
      "bg-[#060607]",
      "border-[#1A1A1D]/50 border-1",
      "data-[hover=true]:border-[#1A1A1D]/80",
      "group-data-[focus=true]:border-accent/70",
      "h-10",
      "rounded-md",
      "shadow-lg",
      "shadow-black/10",
    ],
    input: ["text-white", "placeholder:text-gray-500/70", "text-xs", "border-none", "text-[16px]"],
    description: "text-xs text-gray-400 mt-1.5",
    errorMessage: "text-tiny text-danger mt-1",
  };

  // Check if a search is pending (debounce hasn't caught up yet)
  const isSearchPending = searchQuery !== debouncedQuery;

  const EmptyContent = () => {
    if (isSearching || isSearchPending)
      return (
        <div className="w-full flex items-center justify-center text-accent gap-2">
          <Spinner className="" color="current" />
          Searching...
        </div>
      );

    if (!searchQuery.length)
      return (
        <p className="text-gray-600 flex flex-col items-center justify-center text-center">
          <MagnifyingGlassIcon size={40} />
          Start by searching the Roblox username/display name
        </p>
      );

    if (searchQuery.length && searchResults.length === 0)
      return (
        <p className="text-gray-600 flex flex-col items-center justify-center text-center">
          <SmileyXEyesIcon size={40} />
          No results found with this name
        </p>
      );
  };

  return (
    <motion.div
      animate="show"
      className="space-y-6 w-1/4"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.containerWithDelay}
    >
      {/* Search Interface */}
      <Card className="bg-linear-to-br from-[#0A0A0B] to-[#1A1A1D]/20 border border-[#1A1A1D]/50 shadow-2xl shadow-black/25">
        <CardBody className="p-6">
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
                <MagnifyingGlassIcon className="text-roblox text-xl" size={24} />
              </div>
              <div>
                <h3 className="text-white text-lg font-bold">User Search</h3>
                <p className="text-sm text-gray-400">
                  {selectedUser ? "Selected User" : "Search for any user on Roblox"}
                </p>
              </div>
            </div>
          </div>

          {selectedUser ? (
            <motion.div
              animate="show"
              exit="exit"
              initial="hidden"
              variants={ADMIN_ANIMATION_VARIANTS.listItem}
            >
              <UserChip isRemovable size="lg" user={selectedUser} onRemove={onUserRemove} />
            </motion.div>
          ) : (
            <>
              {/* Search Input */}
              <Autocomplete
                classNames={{
                  base: "w-full",
                  listbox: "bg-[#0A0A0B] border-[#1A1A1D]/50 rounded-lg shadow-2xl",
                  popoverContent: "bg-[#0A0A0B] border-[#1A1A1D]/50 rounded-lg shadow-2xl",
                }}
                defaultItems={searchResults}
                inputProps={{
                  classNames: inputStyles,
                }}
                isLoading={isSearching || isSearchPending}
                listboxProps={{
                  classNames: {
                    //base:,
                  },
                  emptyContent: <EmptyContent />,
                }}
                items={searchResults}
                placeholder="Start searching for a user..."
                startContent={<MagnifyingGlassIcon className="text-[#EA384D] text-xl" size={24} />}
                onInputChange={setSearchQuery}
                onSelectionChange={(key) => {
                  if (key) {
                    const user = searchResults.find(
                      (u) => `${u.id}-${u.username}` === key.toString(),
                    );
                    if (user) {
                      onUserSelect(user);
                    }
                  }
                }}
              >
                {(item) => (
                  <AutocompleteItem
                    key={`${item.id}-${item.username}`}
                    startContent={
                      <Avatar
                        alt={item.username}
                        className="w-8 h-8"
                        src={item.avatarUrl || "/images/roblox-placeholder.png"}
                      />
                    }
                    textValue={item.username}
                  >
                    <div className="flex flex-col">
                      <span className="font-bold text-white">{item.displayName}</span>
                      <span className="text-xs text-gray-400">@{item.username}</span>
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
