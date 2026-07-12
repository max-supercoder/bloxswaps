import { Button, Modal } from "@heroui/react";
import { ArrowsDownUpIcon } from "@phosphor-icons/react";
import SortModalItem from "@web/src/components/trade/modals/SortModalItem";
import type { SortOption } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";

interface Props {
  onOpenChange: (isOpen: boolean) => void;
  isDrawerOpened: boolean;
  onClose: () => void;
  sortOptions: SortOption[];
  selectedSortId: SortOption["id"];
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
    <Modal>
      <Modal.Backdrop
        isOpen={isDrawerOpened}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
          onOpenChange(open);
        }}
        variant="opaque"
      >
        <Modal.Container
          className="flex h-[100dvh] w-full max-w-full justify-center overflow-y-hidden p-2 min-[912px]:hidden"
          placement="bottom"
          size="lg"
        >
          <Modal.Dialog className="relative mt-auto rounded-none border-transparent bg-transparent shadow-none outline-none">
            <div className="bg-overlay border border-white/6 h-fit w-full self-stretch flex-col justify-center items-center flex rounded-lg overflow-hidden">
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
              className="gap-1.5 flex justify-center items-center p-4 mt-2 bg-overlay border border-white/6 w-full rounded-lg text-white/60 hover:text-white transition-colors"
              onPress={onClose}
            >
              <p className="text-sm font-medium">{t("COMMON.CANCEL")}</p>
            </Button>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
