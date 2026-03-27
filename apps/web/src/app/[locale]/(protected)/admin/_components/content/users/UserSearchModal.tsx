"use client";

import { Modal, SearchField, Spinner } from "@heroui/react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import { useAdminStore } from "@web/src/stores/admin";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { useEffect, useState } from "react";

interface UserSearchModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

export default function UserSearchModal({
  isOpen,
  onOpenChange,
}: UserSearchModalProps) {
  const { setSelectedUser } = useAdminStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery("");
      setDebouncedQuery("");
    }
  }, [isOpen]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: searchResults = [], isFetching } = useQuery({
    queryKey: ["robloxUserSearch", debouncedQuery],
    queryFn: async () => {
      const response = await fetch(
        `/api/roblox/identity?username=${encodeURIComponent(debouncedQuery)}`,
      );

      if (!response.ok) {
        return [];
      }

      const data = (await response.json()) as AdminSearchResultRobloxUser;
      return data.id ? [data] : [];
    },
    enabled: debouncedQuery.length >= 2,
    staleTime: 30 * 1000,
  });

  const handleUserSelect = (user: AdminSearchResultRobloxUser) => {
    setSelectedUser(user);
    onOpenChange(false);
  };

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="opaque"
        onOpenChange={onOpenChange}
      >
        <Modal.Container
          className="w-full max-w-md"
          placement="center"
          size="md"
        >
          <Modal.Dialog className="relative w-full overflow-hidden rounded-[14px] border border-[#1A1A1D]/50 bg-[#0A0A0B] shadow-xl">
            <Modal.CloseTrigger className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
            <Modal.Header className="flex items-center gap-3 border-b border-[#1A1A1D]/50 px-6 py-4">
              <div className="rounded-[12px] bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 p-2">
                <MagnifyingGlassIcon className="text-roblox" size={24} />
              </div>
              <div>
                <Modal.Heading className="text-lg font-bold text-white">
                  User Search
                </Modal.Heading>
                <p className="text-sm text-gray-400">
                  Search for any user on Roblox
                </p>
              </div>
            </Modal.Header>

            <Modal.Body className="space-y-4 px-6 py-6">
              <SearchField
                aria-label="Search Roblox users"
                className="w-full"
                fullWidth
                value={searchQuery}
                variant="secondary"
                onChange={setSearchQuery}
              >
                <SearchField.Group className="flex h-11 items-center rounded-[12px] border border-[#1A1A1D]/50 bg-[#060607] transition-colors focus-within:border-accent/70">
                  <SearchField.SearchIcon className="ms-3 h-4 w-4 text-[#EA384D]" />
                  <SearchField.Input
                    className="min-w-0 flex-1 bg-transparent px-3 text-sm text-white placeholder:text-gray-500/70 outline-none"
                    placeholder="Start searching for a user..."
                  />
                  {searchQuery ? (
                    <SearchField.ClearButton
                      aria-label="Clear search"
                      className="me-2 h-6 w-6 rounded text-gray-400 transition-colors hover:text-white"
                      onPress={() => setSearchQuery("")}
                    />
                  ) : null}
                </SearchField.Group>
              </SearchField>

              <div className="max-h-80 overflow-y-auto rounded-[12px] border border-[#1A1A1D]/40 bg-[#060607]">
                {debouncedQuery.length < 2 ? (
                  <div className="px-4 py-8 text-center text-sm text-gray-500">
                    Enter at least 2 characters to search.
                  </div>
                ) : isFetching ? (
                  <div className="flex items-center justify-center gap-3 px-4 py-8 text-sm text-gray-400">
                    <Spinner color="current" size="sm" />
                    Searching Roblox...
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-gray-500">
                    No matching users found.
                  </div>
                ) : (
                  <div className="divide-y divide-[#1A1A1D]/30">
                    {searchResults.map((user) => (
                      <button
                        key={`${user.id}-${user.username}`}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#1A1A1D]/30"
                        type="button"
                        onClick={() => handleUserSelect(user)}
                      >
                        <RobloxAvatar
                          alt={user.username}
                          className="h-8 w-8"
                          src={
                            user.avatarUrl || "/images/roblox-placeholder.png"
                          }
                        />
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">
                            {user.displayName}
                          </div>
                          <div className="truncate text-xs text-gray-400">
                            @{user.username}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
