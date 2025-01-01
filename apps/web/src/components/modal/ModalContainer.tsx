import { Modal, ModalContent } from '@nextui-org/react';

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
}: ISendItemsModal) {
  return (
    <Modal
      backdrop="blur"
      classNames={{
        base: 'w-full max-w-full border-transparent outline-none',
        wrapper: 'w-full overflow-y-hidden',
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
