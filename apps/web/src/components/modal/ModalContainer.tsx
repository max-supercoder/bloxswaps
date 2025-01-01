import { Modal, ModalContent } from '@nextui-org/react';
import React from 'react';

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
      isOpen={isDrawerOpened}
      onOpenChange={onOpenChange}
      onClose={onClose}
      hideCloseButton={true}
      classNames={{
        base: 'w-full max-w-full border-transparent outline-none',
        wrapper: 'w-full overflow-y-hidden',
      }}
      backdrop="blur"
    >
      <ModalContent className={classes}>{children}</ModalContent>
    </Modal>
  );
}
