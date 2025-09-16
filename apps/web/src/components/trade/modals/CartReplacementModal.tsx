import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@heroui/react';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import { SelectableItem, useCartStore } from '@web/src/stores/cart';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';

type CartSide = 'send' | 'receive';

const getSideLabel = (side: CartSide): string => {
  return side === 'send' ? 'Your Offer' : 'You Receive';
};

const getItemPrice = (item: SelectableItem, side: CartSide): number => {
  const price = side === 'send' ? item.currentPrices?.buyPrice : item.currentPrices?.sellPrice;
  return Number(price ?? 0);
};

const RenderItemPreview = ({ item, side }: { item: SelectableItem; side: CartSide }) => {
  const price = useMemo(() => getItemPrice(item, side), [item, side]);
  return (
    <div className="flex items-center gap-3">
      <div className="w-14 h-14 rounded-md overflow-hidden bg-[#141823] flex items-center justify-center">
        {item.image ? (
          <Image
            alt={item.displayName || 'Item'}
            className="object-cover"
            height={64}
            src={item.image}
            width={64}
          />
        ) : (
          <span className="text-white/70 text-lg font-semibold">
            {item.displayName?.charAt(0) || '?'}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white truncate">
          {item.displayName || 'Unnamed item'}
        </p>
        <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
          {item.rarity && (
            <span className="uppercase tracking-wide">{item.chroma ? 'CHROMA' : item.rarity}</span>
          )}
          <span className="flex items-center gap-1 text-white">
            <CoinIcon className="w-4 h-4" />
            {price.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
};

const CartReplacementModal = () => {
  const replacementPrompt = useCartStore((state) => state.replacementPrompt);
  const selectedSendItems = useCartStore((state) => state.selectedSendItems);
  const selectedReceiveItems = useCartStore((state) => state.selectedReceiveItems);
  const replaceItem = useCartStore((state) => state.replaceItem);
  const closeReplacementPrompt = useCartStore((state) => state.closeReplacementPrompt);

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedItemId(null);
  }, [replacementPrompt]);

  const isOpen = !!replacementPrompt;
  const side: CartSide | null = replacementPrompt ? replacementPrompt.side : null;
  const items = side === 'send' ? selectedSendItems : selectedReceiveItems;
  const newItem = replacementPrompt?.newItem ?? null;

  const handleClose = useCallback(() => {
    closeReplacementPrompt();
  }, [closeReplacementPrompt]);

  const handleReplace = useCallback(() => {
    if (selectedItemId) {
      replaceItem(selectedItemId);
    }
  }, [replaceItem, selectedItemId]);

  if (!replacementPrompt || !side || !newItem) {
    return null;
  }

  return (
    <Modal
      backdrop="opaque"
      isOpen={isOpen}
      placement="center"
      size="md"
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
        }
      }}
    >
      <ModalContent className="bg-[#0C0E15] border border-[#1E2435] text-white">
        <ModalHeader className="flex flex-col items-start gap-1">
          <p className="text-lg font-semibold">Cart limit reached</p>
          <p className="text-xs text-gray-400">
            You can only keep four items in {getSideLabel(side)}. Choose one to replace or cancel
            the new selection.
          </p>
        </ModalHeader>
        <ModalBody className="space-y-4">
          <div>
            <p className="text-xs text-gray-400 mb-2 uppercase tracking-wide">Incoming item</p>
            <div className="rounded-lg border border-[#1E2435] bg-[#101523] p-3">
              <RenderItemPreview item={newItem} side={side} />
            </div>
          </div>

          <div>
            <p className="text-xs text-gray-400 mb-2 uppercase tracking-wide">
              Replace an existing item
            </p>
            <div className="space-y-2">
              {items.map((item) => {
                const isSelected = selectedItemId === item.id;
                return (
                  <button
                    key={item.id}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#EA384D] bg-[#191F30]'
                        : 'border-[#1E2435] bg-[#101523] hover:border-[#293147]'
                    }`}
                    type="button"
                    onClick={() => setSelectedItemId(item.id)}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <RenderItemPreview item={item} side={side} />
                      {item.selectedQuantity > 1 && (
                        <span className="text-xs font-medium text-gray-400">
                          x{item.selectedQuantity}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </ModalBody>
        <ModalFooter className="flex justify-end gap-2">
          <Button className="bg-transparent text-gray-300" variant="flat" onPress={handleClose}>
            Cancel
          </Button>
          <Button
            className="bg-btn-grad text-white"
            isDisabled={!selectedItemId}
            onPress={handleReplace}
          >
            Replace item
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default CartReplacementModal;
