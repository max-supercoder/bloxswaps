import { Button, Modal, ModalContent } from "@heroui/react";
import { ArrowsDownUpIcon } from "@phosphor-icons/react";
import SortModalItem from "@web/src/components/trade/modals/SortModalItem";
import type { SortOption } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";

interface Props {
  onOpenChange: () => void;
  isDrawerOpened: boolean;
  onClose: () => void;
  sortOptions: SortOption[];
  selectedSortId: string;
  onSortChange: (option: SortOption) => void;
}

export default function SortModal({
  onOpenChange,
  isDrawerOpened,
  onClose,
  sortOptions,
  selectedSortId,
  onSortChange,
}: Props) {
  const t = useTranslations();
  return (
    <Modal
      backdrop="opaque"
      classNames={{
        base: "w-full  max-w-full ",
        wrapper:
          "w-full p-2 overflow-y-hidden flex min-[912px]:hidden h-[100dvh] !items-end justify-center",
      }}
      hideCloseButton={true}
      isOpen={isDrawerOpened}
      size="lg"
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="border-transparent outline-none m-0! shadow-none bg-transparent">
        <div className="bg-[#0c0f18] border border-white/6 h-fit w-full self-stretch flex-col justify-center items-center flex rounded-lg overflow-hidden">
          {sortOptions.map((option, index) => (
            <SortModalItem
              key={option.id}
              hideDivider={index === sortOptions.length - 1}
              Icon={option.icon || ArrowsDownUpIcon}
              isSelected={option.id === selectedSortId}
              title={t(option.labelKey)}
              onPress={() => {
                onSortChange(option);
                onClose();
              }}
            />
          ))}
        </div>
        <Button
          className="gap-1.5 flex justify-center items-center p-4 mt-2 bg-[#0c0f18] border border-white/6 w-full rounded-lg text-white/60 hover:text-white transition-colors"
          onPress={onClose}
        >
          <p className="text-sm font-medium">{t("COMMON.CANCEL")}</p>
        </Button>
      </ModalContent>
    </Modal>
  );
}
