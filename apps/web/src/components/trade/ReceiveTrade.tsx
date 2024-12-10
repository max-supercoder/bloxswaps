/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { data, getBorderColor, getGradient, Item } from '@web/src/app/(translated)/[locale]/trade/client'
import ItemCard from '@web/src/components/item/ItemCard'
import OfferTradeCard from '@web/src/components/trade/OfferTradeCard'
import { useProductsContext } from '@web/src/hooks/products'
import React from 'react'

export default function ReceiveTrade() {
  const { selectedReceiveItems, setSelectedReceiveItems } = useProductsContext();

  const handleUpdateReceiveItems = (item: Item) => {
    setSelectedReceiveItems([...selectedReceiveItems, item])
  }
  return (
    <div className='h-full'>
      <OfferTradeCard
        title="Your Receive"
        subtitle="Choose the items you want to receive from our inventory."
        body="Pick your dream MM2 items from the right to complete the trade."
        isRight={true}
      />
      <div
        className='mt-0 min-[912px]:mt-2 p-4 rounded-md w-full grid grid-cols-[repeat(auto-fill,minmax(100px,_1fr))] min-[912px]:grid-cols-[repeat(auto-fill,minmax(118.6px,_1fr))] items-center gap-2 justify-center bg-dark overflow-y-scroll max-h-[calc(100dvh-274px)] min-[912px]:max-h-[calc(100dvh-391px)]'
      >
        {data.map(
          (_item, index: number) =>
            <ItemCard onClick={(item) => handleUpdateReceiveItems(item)} key={index} item={data[index].item} gradient={getGradient(data[index].variant)!} borderColor={getBorderColor(data[index].variant)!} color={data[index].color} isRight={true} />
        )

        }

      </div>
    </div>

  )
}
