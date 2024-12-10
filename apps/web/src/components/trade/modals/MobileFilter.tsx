import { Button, Divider, Modal, ModalContent, useDisclosure } from '@nextui-org/react'
import PriceSelector from '@web/src/components/trade/PriceSelector'
import RarityFilters from '@web/src/components/trade/RarityFilters'
import { XIcon } from 'lucide-react'
import React from 'react'

interface Props {
  onOpen: () => void,
  isDrawerOpened: boolean
  onClose: () => void
}

export default function MobileFilter({ onOpen, isDrawerOpened, onClose }: Props) {

  return (
    <Modal isOpen={isDrawerOpened}
      onClose={onClose}
    >
      <ModalContent className='border-transparent outline-none'>
        <div className='fixed top-0 left-0 z-50 bg-dark w-full h-full pb-[48px]'>
          <div className="w-full flex justify-between items-center p-4 border-b-1 border-[#161A26]">
            <p className="text-white text-lg font-bold font-rubik">Filters</p>
            <Button
              onClick={onClose}
              aria-label={isDrawerOpened ? 'Close Menu' : 'Open Menu'}
              className='min-w-0 w-fit h-fit p-0'>
              <XIcon
                color='#FFFFFF'
                className='h-6 w-6'
              />
            </Button>
          </div>
          <div className="flex flex-col items-center mt-4  w-full p-4">
            <div className="flex w-full justify-between items-center">
              <p className='text-white text-xs font-bold font-rubik'>Filter Items</p>
              <Button
                className='h-fit min-w-[46px] bg-dark-red py-1 px-2.5 rounded-md'>
                <p className="text-white text-[10px] leading-3 font-semibold font-rubik">
                  Reset
                </p>
              </Button>
            </div>
            <Divider className='mt-2.5 w-full border-[#323951]' />
            <PriceSelector highestPrice={100} />
            <RarityFilters />

          </div>
        </div>
      </ModalContent>

    </Modal>
  )
}
