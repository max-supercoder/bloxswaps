import { Button, cn, Modal } from "@heroui/react";
import { CheckCircleIcon } from "@phosphor-icons/react";
import { useInventoryStore } from "@web/src/stores/inventory";

interface ViewModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onClose: () => void;
  views: string[];
  onViewChange: (view: number) => void;
}

export default function ViewModal({
  isOpen,
  onOpenChange,
  onClose,
  views,
  onViewChange,
}: ViewModalProps) {
  const { sendTradeActiveTab, setSendTradeActiveTab } = useInventoryStore();

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
          onOpenChange(open);
        }}
      >
        <Modal.Container className="w-full max-w-md" placement="center">
          <Modal.Dialog className="relative w-full overflow-hidden rounded-[14px] border border-white/8 bg-zinc-950 shadow-xl">
            <Modal.CloseTrigger className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
            <div className="flex flex-col gap-4 px-6 py-6">
              <div className="flex flex-col gap-0 overflow-hidden rounded-[12px] bg-zinc-950">
                {views.map((view, index) => (
                  <Button
                    key={view}
                    className={cn(
                      "flex items-center justify-between border-b border-zinc-800 px-4 py-3",
                      sendTradeActiveTab === index && "bg-zinc-800",
                      views.length - 1 === index
                        ? "rounded-b-[12px] rounded-t-none"
                        : "rounded-none",
                    )}
                    onPress={() => {
                      setSendTradeActiveTab(index);
                      onClose();
                      onViewChange(index);
                    }}
                  >
                    {view}
                    {sendTradeActiveTab === index && (
                      <CheckCircleIcon className="h-5 w-5 text-ellipsis" />
                    )}
                  </Button>
                ))}
              </div>
              <Button
                className="h-10 rounded-[12px] bg-zinc-950 px-4"
                onPress={onClose}
              >
                Close
              </Button>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
