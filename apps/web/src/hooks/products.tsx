import { Item } from '@web/src/app/(translated)/[locale]/trade/client';
import { createContext, ReactNode, useContext, useMemo, useState } from 'react';

type ProductsContextType = {
  selectedSendItems: Item[];
  setSelectedSendItems: (items: Item[]) => void;
  selectedReceiveItems: Item[];
  setSelectedReceiveItems: (items: Item[]) => void;
  removeItemFromSendItems: (item: Item) => void;
  removeItemFromReceiveItems: (item: Item) => void;
  reduceSendItemQuantity: (item: Item) => void;
  reduceReceiveItemQuantity: (item: Item) => void;
  increaseReceiveItemQuantity: (item: Item) => void;
  increaseSendItemQuantity: (item: Item) => void;
};

const ProductsContext = createContext<ProductsContextType>({
  selectedSendItems: [],
  setSelectedSendItems: () => {
    //set
  },
  selectedReceiveItems: [],
  setSelectedReceiveItems: () => {
    //set
  },
  removeItemFromSendItems: () => {
    //set
  },
  removeItemFromReceiveItems: () => {
    //set
  },
  reduceSendItemQuantity: () => {
    //set
  },
  reduceReceiveItemQuantity: () => {
    //set
  },
  increaseReceiveItemQuantity: () => {
    //set
  },
  increaseSendItemQuantity: () => {
    //set
  },
});

interface ProductsProviderProps {
  children: ReactNode;
}

export const ProductsProvider = ({ children }: ProductsProviderProps) => {
  const [selectedSendItems, setSelectedSendItems] = useState<Item[]>([]);
  const [selectedReceiveItems, setSelectedReceiveItems] = useState<Item[]>([]);

  const removeItemFromSendItems = (item: Item) => {
    setSelectedSendItems(() => selectedSendItems.filter((it) => it.title !== item.title));
  };

  const removeItemFromReceiveItems = (item: Item) => {
    setSelectedReceiveItems(() => selectedReceiveItems.filter((it) => it.title !== item.title));
  };

  const reduceSendItemQuantity = (item: Item) => {
    const localSelectedSendItems = [...selectedSendItems];
    const index = localSelectedSendItems.indexOf(item as Item);
    if (index !== -1 && localSelectedSendItems[index]?.quantity !== undefined) {
      if (localSelectedSendItems[index].quantity > 1) {
        localSelectedSendItems[index].quantity -= 1;
      } else {
        localSelectedSendItems.splice(index, 1);
      }
    }
    setSelectedSendItems(localSelectedSendItems);
  };

  const reduceReceiveItemQuantity = (item: Item) => {
    const localSelectedReceiveItems = [...selectedReceiveItems];
    const index = localSelectedReceiveItems.indexOf(item as Item);
    if (index !== -1 && localSelectedReceiveItems[index]?.quantity !== undefined) {
      if (localSelectedReceiveItems[index].quantity > 1) {
        localSelectedReceiveItems[index].quantity -= 1;
      } else {
        localSelectedReceiveItems.splice(index, 1);
      }
    }
    setSelectedReceiveItems(localSelectedReceiveItems);
  };

  const increaseSendItemQuantity = (item: Item) => {
    const localSelectedSendItems = [...selectedSendItems];
    const index = localSelectedSendItems.indexOf(item as Item);
    if (index !== -1 && localSelectedSendItems[index]) {
      localSelectedSendItems[index].quantity = localSelectedSendItems[index].quantity + 1;
    }
    setSelectedSendItems(localSelectedSendItems);
  };

  const increaseReceiveItemQuantity = (item: Item) => {
    const localSelectedReceiveItems = [...selectedReceiveItems];
    const index = localSelectedReceiveItems.indexOf(item as Item);
    if (index !== -1 && localSelectedReceiveItems[index]) {
      localSelectedReceiveItems[index].quantity = localSelectedReceiveItems[index].quantity + 1;
    }
    setSelectedReceiveItems(localSelectedReceiveItems);
  };

  const contextValue: ProductsContextType = useMemo(
    () => ({
      selectedSendItems,
      setSelectedSendItems,
      selectedReceiveItems,
      setSelectedReceiveItems,
      removeItemFromSendItems,
      removeItemFromReceiveItems,
      reduceSendItemQuantity,
      reduceReceiveItemQuantity,
      increaseReceiveItemQuantity,
      increaseSendItemQuantity,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedSendItems, selectedReceiveItems]
  );

  return <ProductsContext.Provider value={contextValue}>{children}</ProductsContext.Provider>;
};

export const useProductsContext = () => {
  const context = useContext(ProductsContext);
  if (!context) {
    throw new Error('useProductContext must be used within a ProductProvider');
  }
  return context;
};

export default ProductsContext;
