import { Button, Divider, Modal, ModalContent, useDisclosure } from '@nextui-org/react';
import SortModalItem from '@web/src/components/trade/modals/SortModalItem';
import PriceSelector from '@web/src/components/trade/PriceSelector';
import RarityFilters from '@web/src/components/trade/RarityFilters';
import { ArrowUpNarrowWideIcon, XIcon } from 'lucide-react';
import React from 'react';

interface Props {
  onOpenChange: () => void;
  isDrawerOpened: boolean;
  onClose: () => void;
}

export default function SortModal({ onOpenChange, isDrawerOpened, onClose }: Props) {
  console.log(isDrawerOpened);
  return (
    <Modal
      isOpen={isDrawerOpened}
      onOpenChange={onOpenChange}
      onClose={onClose}
      hideCloseButton={true}
      classNames={{
        base: 'w-full  max-w-full',
        wrapper:
          'w-full p-2 overflow-y-hidden flex min-[912px]:hidden h-screen !items-end justify-center',
      }}
      backdrop="blur"
    >
      <ModalContent className="border-transparent outline-none !m-0 shadow-none bg-transparent">
        {/* <div className="w-full p-2 flex min-[912px]:hidden rounded-lg flex-col bg-neutral-900/75 h-screen items-center justify-end"> */}
        <div className="bg-zinc-950 h-fit w-full self-stretch flex-col justify-center items-center flex rounded-lg">
          <SortModalItem title="Price: Highest First" />
          <SortModalItem title="Price: Lowest First" />
          <SortModalItem title="Price: Highest First" hideDivider={true} />
        </div>
        <Button
          onClick={onClose}
          className="gap-1.5 flex justify-center items-center p-4 mt-2 bg-zinc-950 w-full rounded-lg"
        >
          <p className="text-white text-sm font-medium font-rubik ">Cancel</p>
        </Button>
        {/* </div> */}
      </ModalContent>
    </Modal>
  );
}
