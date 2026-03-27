import { SearchField } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

export default function SearchModal({
  isOpen,
  search,
  setSearch,
  onClose,
}: {
  search: string;
  setSearch: (search: string) => void;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onClose: () => void;
}) {
  const t = useTranslations();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <button
        type="button"
        className="fixed inset-0 z-100 bg-black/70 backdrop-blur-sm cursor-default"
        onClick={onClose}
        aria-label="Close search"
      />
      {/* Search overlay - gradient fades from dark to transparent */}
      <div className="fixed inset-x-0 top-0 z-110 bg-linear-to-b from-[#0a0d15] to-transparent px-3 pt-3 pb-10">
        <SearchField
          aria-label={t("PAGES.TRADE.SEARCH_CARD.PLACEHOLDER")}
          autoFocus
          className="w-full"
          value={search}
          variant="secondary"
          onChange={setSearch}
        >
          <SearchField.Group className="h-12 border-0 bg-transparent px-3 shadow-none">
            <SearchField.SearchIcon className="text-white/25" />
            <SearchField.Input
              className="flex-1 bg-transparent text-sm text-white/80 placeholder:text-white/50 caret-white/40"
              enterKeyHint="search"
              placeholder={t("PAGES.TRADE.SEARCH_CARD.PLACEHOLDER")}
            />
            <SearchField.ClearButton className="text-white/30 hover:text-white/60" />
          </SearchField.Group>
        </SearchField>
      </div>
    </>
  );
}
