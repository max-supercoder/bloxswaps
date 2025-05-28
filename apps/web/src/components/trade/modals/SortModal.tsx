import { Button, Modal, ModalContent } from '@heroui/react';
import SortModalItem from '@web/src/components/trade/modals/SortModalItem';
import { SortOption } from '@web/src/stores/products';
import { ArrowUpNarrowWideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface Props {
  onOpenChange: () => void;
  isDrawerOpened: boolean;
  onClose: () => void;
  isRight: boolean | undefined;
  sortOptions: SortOption[];
  selectedSortId: string;
  onSortChange: (option: SortOption) => void;
}

export default function SortModal({
  onOpenChange,
  isDrawerOpened,
  onClose,
  isRight,
  sortOptions,
  selectedSortId,
  onSortChange,
}: Props) {
  const t = useTranslations();
  return (
    <Modal
      backdrop="opaque"
      classNames={{
        base: 'w-full  max-w-full ',
        wrapper:
          'w-full p-2 overflow-y-hidden flex min-[912px]:hidden h-[100dvh] !items-end justify-center',
      }}
      hideCloseButton={true}
      isOpen={isDrawerOpened}
      size="lg"
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="border-transparent outline-none !m-0 shadow-none bg-transparent">
        {/* <div className="w-full p-2 flex min-[912px]:hidden rounded-lg flex-col bg-neutral-900/75 h-screen items-center justify-end"> */}
        <div className="bg-zinc-950 h-fit w-full self-stretch flex-col justify-center items-center flex rounded-lg">
          {sortOptions.map((option, index) => (
            <SortModalItem
              key={option.id}
              hideDivider={index === sortOptions.length - 1}
              Icon={option.icon || ArrowUpNarrowWideIcon}
              isSelected={option.id === selectedSortId}
              title={option.label}
              onPress={() => {
                onSortChange(option);
                onClose();
              }}
            />
          ))}
        </div>
        <Button
          className="gap-1.5 flex justify-center items-center p-4 mt-2 bg-zinc-950 w-full rounded-lg"
          onPress={onClose}
        >
          <p className="text-white text-sm font-medium  ">{t('COMMON.CANCEL')}</p>
        </Button>
        {/* </div> */}
      </ModalContent>
    </Modal>
  );
}
