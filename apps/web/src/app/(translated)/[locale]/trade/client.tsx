'use client';
import { Button, Tab, Tabs, useDisclosure } from '@nextui-org/react';
import SendItemsModal from '@web/src/components/delivery-flow/modals/SendItemsModal';
import Logo from '@web/src/components/icons/Logo';
import MidFilters from '@web/src/components/trade/MidFilters';
import ReceiveTrade from '@web/src/components/trade/ReceiveTrade';
import SendTrade from '@web/src/components/trade/SendTrade';
import { useAuthContext } from '@web/src/hooks/auth';
import { useProductsContext } from '@web/src/hooks/products';
import React from 'react'

export interface Item {
  title: string;
  type: string;
  price: number;
  image: string;
  quantity: number;
}

interface ClientData {
  variant: string
  color: string
  item: Item
}

export const data: ClientData[] = [{
  variant: 'yellow',
  color: '#E5C800',
  item: {
    title: "Icebreaker",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
},
{
  variant: 'red',
  color: '#D70308',
  item: {
    title: "Icebreaker-1",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'purple',
  color: '#7F41EB',
  item: {
    title: "Icebreaker-2",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }

}, {
  variant: 'orange',
  color: '#F09535',
  item: {
    title: "Icebreaker-3",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
},
{
  variant: 'multi-color',
  color: 'linear-gradient(-60deg, #0F121C00 0%, #D900001A 100%, #E0DA321A 100%, #01D8031A 100%, #00D0DA1A 100%, #3E0FD61A 100%, #DC06E01A 100%, #0F121C001A 100%, #0F121C00 0%)'
  , item: {
    title: "Icebreaker-4",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'pink',
  color: '#FE02D3', item: {
    title: "Icebreaker-5",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'green',
  color: '#00CB00', item: {
    title: "Icebreaker-6",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'aqua',
  color: '#75FBFC', item: {
    title: "Icebreaker-7",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'gray',
  color: '#878787', item: {
    title: "Icebreaker-8",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
},
{
  variant: 'yellow',
  color: '#E5C800', item: {
    title: "Icebreaker-9",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
},
{
  variant: 'red',
  color: '#D70308', item: {
    title: "Icebreaker-10",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'purple',
  color: '#7F41EB', item: {
    title: "Icebreaker-11",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }

}, {
  variant: 'orange',
  color: '#F09535', item: {
    title: "Icebreaker-12",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'multi-color',
  color: 'linear-gradient(0deg, rgba(15, 18, 28, 0.00) 8.05%, #D90000 24.95%, #E0DA32 35.74%, #01D803 44.55%, #00D0DA 54.2%, #3E0FD6 66.36%, #DC06E0 74.81%, rgba(15, 18, 28, 0.00) 91.95%)',
  item: {
    title: "Icebreaker-13",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'pink',
  color: '#FE02D3',
  item: {
    title: "Icebreaker-14",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'green',
  color: '#00CB00',
  item: {
    title: "Icebreaker-15",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'aqua',
  color: '#75FBFC',
  item: {
    title: "Icebreaker-16",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
}, {
  variant: 'gray',
  color: '#878787',
  item: {
    title: "Icebreaker-17",
    type: "sword",
    price: 2.25,
    image: '/images/knife.png',
    quantity: 1
  }
},
]

export const getGradient = (variant: string) => {
  switch (variant) {
    case 'yellow': return 'bg-yellow-grad';
    case 'red': return 'bg-red-grad';
    case 'purple': return 'bg-purple-grad';
    case 'orange': return 'bg-orange-grad';
    case 'multi-color': return 'bg-multi-color-grad';
    case 'pink': return 'bg-pink-grad';
    case 'green': return 'bg-green-grad';
    case 'aqua': return 'bg-aqua-grad';
    case 'gray': return 'bg-gray-grad';
  }
}

export const getBorderColor = (variant: string) => {
  switch (variant) {
    case 'yellow': return 'border-bs-yellow';
    case 'red': return 'border-bs-red';
    case 'purple': return 'border-bs-purple';
    case 'orange': return 'border-bs-orange';
    case 'multi-color': return 'border-multi-gradient';
    case 'pink': return 'border-bs-pink';
    case 'green': return 'border-bs-green';
    case 'aqua': return 'border-bs-aqua';
    case 'gray': return 'border-bs-gray';
  }
}


export default function Client() {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isLoggedIn } = useAuthContext();
  const { selectedSendItems, selectedReceiveItems } = useProductsContext();

  return (

    <div className='w-full h-full relative pt-5 min-[912px]:p-5 overflow-hidden bg-[#06080DCC] bg-trade bg-cover'>

      <div className='h-full grid grid-rows-[68px_1fr] min-[912px]:hidden relative'>
        <Tabs aria-label="Options" size='lg' className='w-full ' classNames={
          {
            base: 'w-full max-h-[68px] h-full !p-4 bg-dark',
            tabList: 'w-full h-full min-h-7 bg-inputColor !py-2 gap-0 rounded-md',
            panel: 'p-0 h-full',
            tab: 'w-full h-full min-h-7 p-1',
            cursor: 'bg-btn-grad rounded !text-white',
            tabContent: 'text-center group-data-[selected=true]:text-white text-[#636F9B] text-xs font-medium font-rubik leading-tight',
          }
        }>
          <Tab key="you-offer" title='You Offer' >
            <SendTrade />
          </Tab>
          <Tab key="you-receive" title='You receive'>
            <ReceiveTrade />
          </Tab>
        </Tabs>
        {/* mobile start trade button  */}
        {isLoggedIn === 1 && selectedSendItems.length > 0 && selectedReceiveItems.length > 0 &&
          <div className="w-full absolute min-[786px]:block z-20 bottom-0 left-0 p-4 flex items-center justify-center">
            <Button
              aria-label="start-trade"
              className="max-w-[220px] w-full m-auto py-[16px] bg-btn-grad rounded-md shadow justify-center items-center flex"
              variant='bordered'
              onClick={onOpen}
            >
              <Logo />
              <div className="text-white text-[13px] leading-4 font-semibold font-rubik">Start Trade</div>

            </Button>
          </div>
        }

        <SendItemsModal isDrawerOpened={isOpen} onClose={onClose} onOpenChange={onOpen} />
      </div>
      <div className="hidden min-[912px]:grid min-[912px]:grid-cols-[1fr_260px_1fr] gap-5 justify-center">
        <SendTrade />
        <MidFilters />
        <ReceiveTrade />
      </div>
    </div>


  )
}
