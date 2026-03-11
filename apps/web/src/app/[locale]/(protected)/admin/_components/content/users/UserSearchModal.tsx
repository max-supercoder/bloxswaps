"use client";

import {
  Autocomplete,
  AutocompleteItem,
  Avatar,
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
  Spinner,
} from "@heroui/react";
import { MagnifyingGlassIcon, SmileyXEyesIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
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

  // Reset search when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery("");
      setDebouncedQuery("");
    }
  }, [isOpen]);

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
    input: [
      "text-white",
      "placeholder:text-gray-500/70",
      "text-xs",
      "border-none",
      "text-[16px]",
    ],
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

  const handleUserSelect = (user: AdminSearchResultRobloxUser) => {
    setSelectedUser(user);
    onOpenChange(false);
  };

  return (
    <Modal
      backdrop="opaque"
      classNames={{
        base: "bg-[#0A0A0B] border border-[#1A1A1D]/50",
        backdrop: "bg-black/80",
        header: "border-b border-[#1A1A1D]/50",
      }}
      isOpen={isOpen}
      placement="center"
      size="md"
      onOpenChange={onOpenChange}
    >
      <ModalContent>
        <ModalHeader className="flex items-center gap-3">
          <div className="p-2 bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
            <MagnifyingGlassIcon className="text-roblox text-xl" size={24} />
          </div>
          <div>
            <h3 className="text-white text-lg font-bold">User Search</h3>
            <p className="text-sm text-gray-400 font-normal">
              Search for any user on Roblox
            </p>
          </div>
        </ModalHeader>
        <ModalBody className="py-6">
          <Autocomplete
            classNames={{
              base: "w-full",
              listbox: "bg-[#0A0A0B] border-[#1A1A1D]/50 rounded-lg shadow-2xl",
              popoverContent:
                "bg-[#0A0A0B] border-[#1A1A1D]/50 rounded-lg shadow-2xl",
            }}
            defaultItems={searchResults}
            inputProps={{
              classNames: inputStyles,
            }}
            // isLoading={isSearching || isSearchPending}
            listboxProps={{
              emptyContent: <EmptyContent />,
            }}
            items={searchResults}
            placeholder="Start searching for a user..."
            startContent={
              <MagnifyingGlassIcon
                className="text-[#EA384D] text-xl"
                size={24}
              />
            }
            onInputChange={setSearchQuery}
            onSelectionChange={(key) => {
              if (key) {
                const user = searchResults.find(
                  (u) => `${u.id}-${u.username}` === key.toString(),
                );
                if (user) {
                  handleUserSelect(user);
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
                  <span className="font-bold text-white">
                    {item.displayName}
                  </span>
                  <span className="text-xs text-gray-400">
                    @{item.username}
                  </span>
                </div>
              </AutocompleteItem>
            )}
          </Autocomplete>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
