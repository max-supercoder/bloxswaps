import { cn, Modal, ModalContent, ModalProps, ModalSlots, SlotsToClasses } from '@heroui/react';

import type { JSX } from 'react';

interface ISendItemsModal extends ModalProps {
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
  ...props
}: ISendItemsModal & {
  classNames?: SlotsToClasses<ModalSlots>;
}) {
  return (
    <Modal
      backdrop="blur"
      classNames={{
        ...classNames,
        base: cn('w-full max-w-full border-transparent outline-none', classNames?.base),
        wrapper: cn('w-full overflow-y-hidden', classNames?.wrapper),
      }}
      isOpen={isDrawerOpened}
      onClose={onClose}
      onOpenChange={onOpenChange}
      {...props}
    >
      <ModalContent className={classes}>{children}</ModalContent>
    </Modal>
  );
}
