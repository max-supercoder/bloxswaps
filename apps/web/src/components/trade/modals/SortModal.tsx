import { Button, Modal, ModalContent } from '@nextui-org/react';
import SortModalItem from '@web/src/components/trade/modals/SortModalItem';

interface Props {
  onOpenChange: () => void;
  isDrawerOpened: boolean;
  onClose: () => void;
}

export default function SortModal({ onOpenChange, isDrawerOpened, onClose }: Props) {
  console.log(isDrawerOpened);
  return (
    <Modal
      backdrop="blur"
      classNames={{
        base: 'w-full  max-w-full',
        wrapper:
          'w-full p-2 overflow-y-hidden flex min-[912px]:hidden h-screen !items-end justify-center',
      }}
      hideCloseButton={true}
      isOpen={isDrawerOpened}
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="border-transparent outline-none !m-0 shadow-none bg-transparent">
        {/* <div className="w-full p-2 flex min-[912px]:hidden rounded-lg flex-col bg-neutral-900/75 h-screen items-center justify-end"> */}
        <div className="bg-zinc-950 h-fit w-full self-stretch flex-col justify-center items-center flex rounded-lg">
          <SortModalItem title="Price: Highest First" />
          <SortModalItem title="Price: Lowest First" />
          <SortModalItem hideDivider={true} title="Price: Highest First" />
        </div>
        <Button
          className="gap-1.5 flex justify-center items-center p-4 mt-2 bg-zinc-950 w-full rounded-lg"
          onClick={onClose}
        >
          <p className="text-white text-sm font-medium font-rubik ">Cancel</p>
        </Button>
        {/* </div> */}
      </ModalContent>
    </Modal>
  );
}
