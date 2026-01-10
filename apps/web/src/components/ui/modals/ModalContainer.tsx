import {
  cn,
  Modal,
  ModalContent,
  type ModalProps,
  type ModalSlots,
  type SlotsToClasses,
} from "@heroui/react";

interface ISendItemsModal extends ModalProps {
  isDrawerOpened: boolean;
  onOpenChange: () => void;
  onClose: () => void;
  children: React.ReactNode | React.ReactNode[];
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
        base: cn(
          "w-full max-w-full border-transparent outline-none will-change-[auto]",
          classNames?.base,
        ),
        wrapper: cn("w-full overflow-y-hidden", classNames?.wrapper),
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
