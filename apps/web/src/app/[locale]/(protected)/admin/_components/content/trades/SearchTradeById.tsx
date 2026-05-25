"use client";

import {
  Button,
  Card,
  InputGroup,
  Label,
  Separator,
  Spinner,
  TextField,
  toast,
} from "@heroui/react";
import {
  ClipboardTextIcon,
  MagnifyingGlassIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { TradesTable } from "@web/src/components/trades/TradesTable";
import { useTradeDetailsQuery } from "@web/src/hooks/admin/useTradeDetailsQuery";
import { motion } from "motion/react";
import { useState } from "react";

export default function SearchTradeById() {
  const [inputValue, setInputValue] = useState("");
  const [searchId, setSearchId] = useState<string | undefined>(undefined);

  const {
    data: trade,
    isFetching,
    isError,
    error,
  } = useTradeDetailsQuery(searchId);

  const trimmed = inputValue.trim();
  const isValidId = trimmed.length > 0;

  const handleSearch = () => {
    if (!isValidId) return;
    setSearchId(trimmed);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const pasted = text.trim();
      setInputValue(pasted);
      if (pasted.length > 0) {
        setSearchId(pasted);
      }
    } catch {
      toast.danger("Paste failed", {
        description: "Unable to read from clipboard.",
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
      <Card className="bg-overlay p-5 border border-border/50">
        <div className="mb-4">
          <h3 className="text-white text-sm font-bold mb-1">
            Search Trade by ID
          </h3>
          <p className="text-xs text-gray-400">
            Enter a trade ID to look up its details directly
          </p>
        </div>

        <div className="flex items-end gap-3">
          <TextField className="flex-1">
            <Label className="mb-1.5 text-xs font-bold text-white">
              Trade ID
            </Label>
            <InputGroup className="rounded-md border border-border/50 bg-background transition-colors focus-within:border-accent/70">
              <InputGroup.Input
                className="w-full bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-gray-500 outline-none"
                placeholder="e.g. cmmftd9h20b3rmb01fbkfcxn0"
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
              />
            </InputGroup>
          </TextField>

          <Button
            isIconOnly
            aria-label="Paste from clipboard"
            className="bg-background border border-border/50 hover:border-border/80 text-gray-400 hover:text-white transition-all h-10 w-10 min-w-10 shrink-0"
            variant="ghost"
            onPress={handlePaste}
          >
            <ClipboardTextIcon size={18} />
          </Button>

          <Button
            className="bg-linear-to-r from-accent to-[#D31027] rounded-md justify-center items-center flex border-roblox border-1 shadow-lg hover:shadow-[#D31027] transition-all h-10 shrink-0"
            isDisabled={!isValidId}
            isPending={isFetching}
            variant="primary"
            onPress={handleSearch}
          >
            {({ isPending }) => (
              <>
                {isPending ? null : <MagnifyingGlassIcon size={16} />}
                {isPending ? "Searching..." : "Search"}
              </>
            )}
          </Button>
        </div>

        <Separator className="my-5 bg-surface/50" />

        {isFetching ? (
          <div className="flex justify-center items-center py-12">
            <Spinner color="danger" size="lg" />
          </div>
        ) : isError ? (
          <div className="text-center py-14 px-6 bg-background rounded-md border border-border/30">
            <WarningCircleIcon className="mx-auto text-danger mb-3" size={32} />
            <p className="text-gray-400 mb-1">Trade not found</p>
            <p className="text-xs text-gray-500">
              {error instanceof Error
                ? error.message
                : "No trade exists with that ID"}
            </p>
          </div>
        ) : trade ? (
          <TradesTable
            trades={[trade]}
            page={1}
            pageSize={1}
            totalPages={1}
            total={1}
            onPageChange={() => {}}
            onPageSizeChange={() => {}}
          />
        ) : (
          <div className="text-center py-14 px-6 bg-background rounded-md border border-border/30">
            <MagnifyingGlassIcon
              className="mx-auto text-gray-500 mb-3"
              size={32}
            />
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
