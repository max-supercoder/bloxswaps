import { Modal, ModalContent } from "@heroui/react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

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
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => {
        inputRef.current?.focus();
        if (inputRef.current) {
          inputRef.current.click();
          inputRef.current.focus();
        }
      }, 100);
    }
  }, [isOpen]);

  return (
    <Modal
      backdrop="opaque"
      classNames={{
        base: "bg-transparent max-w-full! mx-0 px-3",
        body: "border-none! p-0!",
        backdrop: "bg-black/60 backdrop-blur-sm",
        closeButton: "hidden",
        wrapper: "items-start pt-3",
      }}
      closeButton={false}
      isOpen={isOpen}
      placement="top"
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="rounded-lg bg-[#0c0f18] border border-white/8 shadow-none! overflow-hidden p-0!">
        <div className="flex items-center h-12 w-full px-3 gap-2">
          <div className="shrink-0 flex items-center justify-center text-white/25">
            <MagnifyingGlassIcon height={16} width={16} />
          </div>
          <input
            ref={inputRef}
            className="flex-1 h-full bg-transparent text-sm text-white/80 placeholder:text-white/25 outline-none caret-white/40"
            placeholder={t("PAGES.TRADE.SEARCH_CARD.PLACEHOLDER")}
            type="text"
            value={search}
            onBlur={onClose}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </ModalContent>
    </Modal>
  );
}
