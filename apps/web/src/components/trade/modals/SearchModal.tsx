import { Modal, ModalContent } from "@heroui/react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useCallback } from "react";

export default function SearchModal({
  isOpen,
  search,
  setSearch,
  onOpenChange,
  onClose,
}: {
  search: string;
  setSearch: (search: string) => void;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onClose: () => void;
}) {
  const t = useTranslations();

  // Use callback ref to focus input immediately when it mounts in the DOM.
  // Safari iOS won't open the keyboard with setTimeout-based focus because
  // it breaks the user gesture chain. autoFocus + callback ref is more reliable.
  const inputCallbackRef = useCallback((node: HTMLInputElement | null) => {
    if (node) {
      requestAnimationFrame(() => node.focus());
    }
  }, []);

  return (
    <Modal
      backdrop="opaque"
      classNames={{
        base: "bg-transparent max-w-full! mx-0 px-3",
        body: "border-none! p-0!",
        backdrop: "bg-black/70",
        closeButton: "hidden",
        wrapper: "items-start pt-3",
      }}
      closeButton={false}
      isOpen={isOpen}
      placement="top"
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="rounded-none bg-transparent border-none shadow-none! overflow-hidden p-0!">
        <div className="flex items-center h-12 w-full px-3 gap-2">
          <div className="shrink-0 flex items-center justify-center text-white/25">
            <MagnifyingGlassIcon height={16} width={16} />
          </div>
          <input
            ref={inputCallbackRef}
            className="flex-1 h-full bg-transparent text-sm text-white/80 placeholder:text-white/25 outline-none caret-white/40"
            enterKeyHint="search"
            placeholder={t("PAGES.TRADE.SEARCH_CARD.PLACEHOLDER")}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </ModalContent>
    </Modal>
  );
}
