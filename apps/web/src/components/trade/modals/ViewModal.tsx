import { Button, cn, Modal, ModalContent } from "@heroui/react";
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
    <Modal
      classNames={{
        closeButton: "hidden",
        base: "bg-transparent",
      }}
      closeButton={false}
      isOpen={isOpen}
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-0 bg-zinc-950 rounded-lg">
            {views.map((view, index) => (
              <Button
                key={view}
                className={cn(
                  "flex justify-between items-center border-b border-zinc-800",
                  sendTradeActiveTab === index && "bg-zinc-800",
                  views.length - 1 === index
                    ? "rounded-b-lg rounded-t-none"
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
          <Button className="bg-zinc-950" onPress={onClose}>
            Close
          </Button>
        </div>
      </ModalContent>
    </Modal>
  );
}
