import { Button } from '@nextui-org/react'
import { Item } from '@web/src/app/(translated)/[locale]/trade/client'
import MultiColorPattern from '@web/src/components/icons/MultiColorPattern'
import Pattern from '@web/src/components/icons/Pattern'
import StackIcon from '@web/src/components/icons/svgs/stack.svg'
import TrashIcon from '@web/src/components/icons/svgs/trash.svg'
import ItemImageWrapper from '@web/src/components/item/ItemImageWrapper'
import ProductsContext from '@web/src/hooks/products'
import clsx from 'clsx'
import Image from 'next/image'
import React, { useContext } from 'react'

interface IItemCard {
  item: Item;
  gradient: string;
  borderColor: string;
  color: string;
  onClick?: (item: Item) => void;
  isInOffer?: boolean;
  isRight?: boolean;
}

export default function ItemCard({ item, gradient, borderColor, color, onClick, isInOffer, isRight }: IItemCard) {
  const { selectedReceiveItems, selectedSendItems, removeItemFromSendItems, removeItemFromReceiveItems, reduceSendItemQuantity, reduceReceiveItemQuantity, increaseReceiveItemQuantity, increaseSendItemQuantity } = useContext(ProductsContext);

  const handleRemoveItem = () => {
    if (isRight) {
      removeItemFromReceiveItems(item);
    } else {
      removeItemFromSendItems(item);
    }
  }

  const handleReduceQty = () => {
    if (isRight) {
      reduceReceiveItemQuantity(item);
    } else {
      reduceSendItemQuantity(item);
    }
  }

  const ItemActions = () => {
    return <div className="absolute bottom-0 right-2 z-1">
      <div className="flex flex-col max-w-[28px] w-full items-center justify-center gap-1">
        <div className="w-full rounded-md border-1 shadow-input flex flex-col items-center justify-center bg-[#191D29] border-grey">
          <Button className='w-fit h-fit px-0 min-w-full' onClick={() => {
            isRight ? increaseReceiveItemQuantity(item) : increaseSendItemQuantity(item);
          }}>
            <p>+</p>
          </Button>
          <p className='text-white text-[10px] font-semibold font-rubik'>
            {item.quantity}
          </p>
          <Button className='w-fit h-fit px-0 min-w-full' onClick={handleReduceQty}>
            <p>-</p>
          </Button>
        </div>
        <Button className='bg-[#EA384D] p-1.5 rounded-none rounded-tr-md rounded-tl-md w-[28px] h-fit min-w-full' onClick={handleRemoveItem}>
          <Image src={TrashIcon} alt='trash-icon' className='w-[10px] object-contain h-[11px]' />
        </Button>
      </div>
    </div>
  }

  return (
    <div className={clsx("w-full h-full min-h-[147.99px] px-2.5 relative py-[15px] overflow-hidden rounded-md border-1 flex-col justify-start items-start flex cursor-pointer z-0", `${gradient} hover:opacity-80 ${borderColor}`)} onClick={() => { if (onClick) onClick(item) }}>
      {!onClick && <div className="absolute right-2 top-2">
        <div className="flex gap-1 items-center justify-center">
          <Image src={StackIcon} height={12} width={12} alt='stack' className='object-cover' />
          <p className='text-right text-slate-500 text-[8px] font-bold font-rubik'>{item.quantity}</p>
        </div>
      </div>
      }
      <div className="absolute top-0 left-0 z-0 w-full h-full" >
        {color.includes('linear-gradient') ? <MultiColorPattern className='w-full h-full' /> : <Pattern className='w-full h-full' color={color} />}
      </div>
      <ItemImageWrapper itemImage={item.image} width={99} height={74} alt='knife' />
      <div className="w-full relative z-1">
        <p className="text-red-500 text-[8px] leading-[10px] font-semibold font-rubik">{item.type}</p>
        <p className="text-white text-[11px] leading-3 font-medium font-rubik">{item.title}</p>
        <p className="text-white text-[11px] leading-4 font-bold font-rubik">${item.price}</p>
      </div>

      {isInOffer ? <></> : (isRight ? selectedReceiveItems.find((items) => items.title === item.title) &&
        (
          <ItemActions />
        ) :
        (selectedSendItems.find((items) => items.title === item.title) && <ItemActions />
        ))}
    </div>


  )
}
