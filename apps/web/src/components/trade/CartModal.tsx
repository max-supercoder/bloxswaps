import { Button, Modal, ModalBody, ModalContent, ModalHeader, Tab, Tabs } from '@nextui-org/react';
import ItemCard from '@web/src/components/item/ItemCard';
import { useProductsStore } from '@web/src/hooks/products';
import React from 'react';
import { FaBoxOpen } from 'react-icons/fa';

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenChange: () => void;
}

const CartModal: React.FC<CartModalProps> = ({ isOpen, onClose, onOpenChange }) => {
  const {
    selectedSendItems,
    selectedReceiveItems,
    removeItemFromReceiveItems,
    removeItemFromSendItems,
  } = useProductsStore();

  return (
    <Modal
      backdrop="blur"
      classNames={{
        closeButton: 'right-2 top-2 h-10 w-10 text-3xl',
        base: 'bg-dark/50',
      }}
      isOpen={isOpen}
      size="full"
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="h-full w-full">
        <ModalHeader>Cart</ModalHeader>
        <ModalBody className="h-full w-full">
          <Tabs
            aria-label="Cart"
            className="w-full "
            classNames={{
              base: 'w-full h-10 !p-0 bg-dark',
              tabList: 'w-full h-full min-h-7 bg-inputColor !py-2 gap-0 rounded-md',
              panel: 'p-0 h-full',
              tab: 'w-full h-full min-h-7 p-1',
              cursor: 'bg-btn-grad rounded !text-white',
              tabContent:
                'text-center group-data-[selected=true]:text-white text-[#636F9B] text-xs font-medium font-rubik leading-tight',
            }}
            size="lg"
          >
            <Tab key="you-offer" title="You Offer">
              {selectedSendItems.length > 0 ? (
                <div className="h-full w-full grid grid-cols-[repeat(auto-fill,minmax(6rem,_1fr))] [grid-auto-rows:8rem] items-center gap-1 justify-center p-2">
                  {selectedSendItems.map((item) => (
                    <ItemCard
                      key={item.id}
                      isInOffer={true}
                      item={item}
                      onClick={() => removeItemFromSendItems(item)}
                    />
                  ))}
                </div>
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center space-y-4">
                  <FaBoxOpen className="text-6xl text-gray-400" />
                  <p className="text-white text-xl font-semibold font-rubik leading-tight">
                    No Items Selected
                  </p>
                  <p className="text-gray-400 text-sm font-medium font-rubik leading-tight text-center max-w-xs">
                    Add some items to your offer to start trading!
                  </p>
                </div>
              )}
            </Tab>
            <Tab key="you-receive" title="You receive">
              {selectedReceiveItems.length > 0 ? (
                <div className="h-full w-full grid grid-cols-[repeat(auto-fill,minmax(6rem,_1fr))] [grid-auto-rows:8rem] items-center gap-1 justify-center p-2">
                  {selectedReceiveItems.map((item) => (
                    <ItemCard
                      key={item.id}
                      isInOffer={true}
                      item={item}
                      onClick={() => removeItemFromReceiveItems(item)}
                    />
                  ))}
                </div>
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center space-y-4">
                  <FaBoxOpen className="text-6xl text-gray-400" />
                  <p className="text-white text-xl font-semibold font-rubik leading-tight">
                    No Items Selected
                  </p>
                  <p className="text-gray-400 text-sm font-medium font-rubik leading-tight text-center max-w-xs">
                    Choose the items you want to receive from us!
                  </p>
                </div>
              )}
            </Tab>
          </Tabs>
          <Button className="w-full bg-btn-grad text-white">Start Trade</Button>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default CartModal;
