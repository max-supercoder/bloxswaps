"use client";

import { Button } from "@heroui/react";
import { MagnifyingGlassIcon, UserIcon } from "@phosphor-icons/react";

interface NoUserSelectedProps {
  onOpenSearch: () => void;
  message?: string;
}

/**
 * NoUserSelected Component
 *
 * Empty state displayed when no user is selected.
 * Shows a prominent button to open the user search modal.
 */
export default function NoUserSelected({
  onOpenSearch,
  message = "Select a user to get started",
}: NoUserSelectedProps) {
  return (
    <div className="text-center py-12 flex flex-col items-center justify-center">
      <div className="p-4 bg-linear-to-r from-[#EA384D]/10 to-[#D31027]/10 rounded-full mb-4">
        <UserIcon className="text-[#EA384D]" size={32} />
      </div>
      <h4 className="text-white font-medium mb-2">No User Selected</h4>
      <p className="text-gray-400 text-sm mb-6 max-w-sm">{message}</p>
      <Button
        className="bg-linear-to-r from-[#EA384D] to-[#D31027] text-white font-medium shadow-lg hover:shadow-[#EA384D]/30 transition-all"
        size="lg"
        startContent={<MagnifyingGlassIcon size={20} />}
        onPress={onOpenSearch}
      >
        Search for a User
      </Button>
    </div>
  );
}
