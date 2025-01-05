import { cn, Modal, ModalContent, ModalSlots, SlotsToClasses } from '@nextui-org/react';

interface ISendItemsModal {
  isDrawerOpened: boolean;
  onOpenChange: () => void;
  onClose: () => void;
  children: JSX.Element | JSX.Element[];
  classes?: string;
}

export default function ModalContainer({
  classes,
  isDrawerOpened,
  onOpenChange,
  onClose,
  children,
  classNames,
}: ISendItemsModal & {
  classNames?: SlotsToClasses<ModalSlots>;
}) {
  return (
    <Modal
      backdrop="blur"
      classNames={{
        base: cn('w-full max-w-full border-transparent outline-none', classNames?.base),
        wrapper: cn('w-full overflow-y-hidden', classNames?.wrapper),
      }}
      hideCloseButton={true}
      isOpen={isDrawerOpened}
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className={classes}>{children}</ModalContent>
    </Modal>
  );
}
