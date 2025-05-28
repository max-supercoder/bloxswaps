import { Input, Modal, ModalContent } from '@heroui/react';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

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
      // Small delay to ensure the modal is fully rendered
      setTimeout(() => {
        inputRef.current?.focus();

        // For mobile: explicitly show keyboard by focusing
        if (inputRef.current) {
          // This helps ensure keyboard appears on mobile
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
        base: 'bg-transparent',
        body: '!border-none',
        backdrop: 'bg-gradient-to-b from-zinc-950 to-zinc-900/10',
        closeButton: 'hidden',
      }}
      closeButton={false}
      isOpen={isOpen}
      placement="top"
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="flex flex-col gap-4 rounded-t-md">
        <Input
          ref={inputRef}
          autoFocus
          className="!border-transparent !focus:border-transparent !focus:ring-0 bg-dark"
          classNames={{
            base: 'h-full w-full max-h-full rounded-t-md justify-start items-center gap-2.5 flex overflow-hidden',
            mainWrapper: 'h-full w-full',
            inputWrapper: 'min-h-full h-12 w-full rounded-md p-0',
            input:
              'h-full text-[11px] placeholder:text-[12px] px-1 placeholder:leading-4 leading-4 !outline-none! border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white',
          }}
          placeholder={t('PAGES.TRADE.SEARCH_CARD.PLACEHOLDER')}
          startContent={
            <div className="h-7 w-7 ml-1 flex items-center justify-center">
              <Search height={15} width={15} />
            </div>
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </ModalContent>
    </Modal>
  );
}
