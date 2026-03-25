import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect } from "react";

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

  // Direct ref-based focus — no portal, so the user-gesture chain from
  // the search-button tap is preserved and iOS Safari opens the keyboard.
  const inputCallbackRef = useCallback((node: HTMLInputElement | null) => {
    if (node) {
      node.focus();
    }
  }, []);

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
      {/* Search overlay — gradient fades from dark to transparent */}
      <div className="fixed inset-x-0 top-0 z-110 bg-linear-to-b from-[#0a0d15] to-transparent px-3 pt-3 pb-10">
        <div className="flex items-center h-12 w-full px-3 gap-2">
          <div className="shrink-0 flex items-center justify-center text-white/25">
            <MagnifyingGlassIcon height={16} width={16} />
          </div>
          <input
            ref={inputCallbackRef}
            aria-label="Search items"
            className="flex-1 h-full bg-transparent text-sm text-white/80 placeholder:text-white/50 outline-none caret-white/40"
            enterKeyHint="search"
            placeholder={t("PAGES.TRADE.SEARCH_CARD.PLACEHOLDER")}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
    </>
  );
}
