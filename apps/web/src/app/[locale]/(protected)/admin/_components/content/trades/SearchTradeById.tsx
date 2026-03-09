"use client";

import { Button, Card, Divider, Input, Spinner, addToast } from "@heroui/react";
import { MagnifyingGlassIcon, ClipboardTextIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useTradeDetailsQuery } from "@web/src/hooks/admin/useTradeDetailsQuery";
import { motion } from "framer-motion";
import { useState } from "react";

import { ADMIN_INPUT_CLASSNAMES } from "../../constants";
import { TradesTable } from "./UserTrades/TradesTable";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function SearchTradeById() {
  const [inputValue, setInputValue] = useState("");
  const [searchId, setSearchId] = useState<string | undefined>(undefined);

  const { data: trade, isFetching, isError, error } = useTradeDetailsQuery(searchId);

  const trimmed = inputValue.trim();
  const isValidUuid = UUID_REGEX.test(trimmed);

  const handleSearch = () => {
    if (!isValidUuid) return;
    setSearchId(trimmed);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const pasted = text.trim();
      setInputValue(pasted);
      if (UUID_REGEX.test(pasted)) {
        setSearchId(pasted);
      }
    } catch {
      addToast({
        title: "Paste failed",
        description: "Unable to read from clipboard.",
        color: "danger",
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <Card className="bg-[#0A0A0B] p-5 border border-[#1A1A1D]/50">
        <div className="mb-4">
          <h3 className="text-white text-sm font-bold mb-1">Search Trade by ID</h3>
          <p className="text-xs text-gray-400">
            Enter a trade ID (UUID) to look up its details directly
          </p>
        </div>

        <div className="flex items-end gap-3">
          <Input
            classNames={ADMIN_INPUT_CLASSNAMES}
            label="Trade ID"
            placeholder="e.g. 3f2a1b4c-5d6e-7f8a-9b0c-1d2e3f4a5b6c"
            value={inputValue}
            onKeyDown={handleKeyDown}
            onValueChange={setInputValue}
          />

          <Button
            isIconOnly
            className="bg-[#060607] border border-[#1A1A1D]/50 hover:border-[#1A1A1D]/80 text-gray-400 hover:text-white transition-all h-10 w-10 min-w-10 shrink-0"
            radius="sm"
            title="Paste from clipboard"
            variant="flat"
            onPress={handlePaste}
          >
            <ClipboardTextIcon size={18} />
          </Button>

          <Button
            className="bg-linear-to-r from-[#EA384D] to-[#D31027] rounded-md justify-center items-center flex border-roblox border-1 shadow-lg hover:shadow-[#D31027] transition-all h-10 shrink-0"
            isDisabled={!isValidUuid}
            isLoading={isFetching}
            radius="sm"
            startContent={!isFetching && <MagnifyingGlassIcon size={16} />}
            variant="shadow"
            onPress={handleSearch}
          >
            Search
          </Button>
        </div>

        {trimmed.length > 0 && !isValidUuid && (
          <p className="text-xs text-danger mt-2 flex items-center gap-1">
            <WarningCircleIcon size={14} />
            Enter a valid UUID format
          </p>
        )}

        <Divider className="my-5 bg-[#1A1A1D]/50" />

        {isFetching ? (
          <div className="flex justify-center items-center py-12">
            <Spinner color="danger" size="lg" />
          </div>
        ) : isError ? (
          <div className="text-center py-14 px-6 bg-[#060607] rounded-md border border-[#1A1A1D]/30">
            <WarningCircleIcon className="mx-auto text-danger mb-3" size={32} />
            <p className="text-gray-400 mb-1">Trade not found</p>
            <p className="text-xs text-gray-500">
              {error instanceof Error ? error.message : "No trade exists with that ID"}
            </p>
          </div>
        ) : trade ? (
          <TradesTable trades={[trade]} />
        ) : (
          <div className="text-center py-14 px-6 bg-[#060607] rounded-md border border-[#1A1A1D]/30">
            <MagnifyingGlassIcon className="mx-auto text-gray-500 mb-3" size={32} />
            <p className="text-gray-400 mb-1">Search for a trade</p>
            <p className="text-xs text-gray-500">
              Paste or type a trade ID above to view its details
            </p>
          </div>
        )}
      </Card>
    </motion.div>
  );
}
