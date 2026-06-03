import { Modal, SearchField } from "@heroui/react";
import { useTranslations } from "next-intl";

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

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onClose();
        }}
        variant="transparent"
      >
        <Modal.Container placement="top" size="full">
          <Modal.Dialog className="rounded-none border-0 bg-transparent shadow-none">
            <button
              type="button"
              aria-label="Close search"
              className="absolute inset-0 z-0 cursor-default"
              onClick={onClose}
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 z-0 h-28 bg-black/35 backdrop-blur-xs mask-[linear-gradient(to_bottom,black_50%,transparent)]" />
            <Modal.Body className="relative z-10 flex-none px-3 pt-3 pb-10">
              <SearchField
                aria-label={t("PAGES.TRADE.SEARCH_CARD.PLACEHOLDER")}
                autoFocus
                className="w-full"
                value={search}
                variant="secondary"
                onChange={setSearch}
                onSubmit={onClose}
              >
                <SearchField.Group className="h-12 border-0 bg-transparent px-3 shadow-none">
                  <SearchField.SearchIcon className="text-white/25" />
                  <SearchField.Input
                    className="flex-1 bg-transparent text-base text-white/80 placeholder:text-white/50 caret-white/40 md:text-sm"
                    enterKeyHint="search"
                    placeholder={t("PAGES.TRADE.SEARCH_CARD.PLACEHOLDER")}
                  />
                  <SearchField.ClearButton className="text-white/30 hover:text-white/60" />
                </SearchField.Group>
              </SearchField>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
