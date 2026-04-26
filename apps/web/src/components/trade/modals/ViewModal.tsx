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
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Body>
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
            </Modal.Body>
            <Modal.Footer>
              <Button fullWidth variant="ghost" onPress={onClose}>
                Close
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
