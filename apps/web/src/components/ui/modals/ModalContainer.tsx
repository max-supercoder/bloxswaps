import { cn, Modal, type ModalProps } from "@heroui/react";
import type { ComponentProps, ReactNode } from "react";

interface ISendItemsModal extends ModalProps {
  isDrawerOpened: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  classes?: string;
  backdrop?: ComponentProps<typeof Modal.Backdrop>["variant"];
  hideCloseButton?: boolean;
  isDismissable?: boolean;
  placement?: ComponentProps<typeof Modal.Container>["placement"];
  scrollBehavior?: ComponentProps<typeof Modal.Container>["scroll"];
  size?: ComponentProps<typeof Modal.Container>["size"];
}

export default function ModalContainer({
  backdrop = "blur",
  classes,
  hideCloseButton = false,
  isDrawerOpened,
  isDismissable = true,
  onOpenChange,
  onClose,
  placement,
  scrollBehavior,
  size,
  children,
  className,
  ...props
}: ISendItemsModal) {
  return (
    <Modal {...props}>
      <Modal.Backdrop
        isDismissable={isDismissable}
        isOpen={isDrawerOpened}
        variant={backdrop}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            onClose();
          }
          onOpenChange?.(isOpen);
        }}
      >
        <Modal.Container
          className={cn(
            "w-full max-w-full overflow-y-hidden border-transparent outline-none will-change-[auto]",
            className,
          )}
          placement={placement}
          scroll={scrollBehavior}
          size={size}
        >
          <Modal.Dialog className={cn("relative", classes)}>
            {hideCloseButton ? null : (
              <Modal.CloseTrigger className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-xl text-2xl text-slate-400 transition-colors hover:text-white" />
            )}
            {children}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
