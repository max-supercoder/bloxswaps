// Category-based inventory mapping
export type CategoryInventoryMap = {
    Weapons: Record<string, number>;
};


// Trade items grouped by direction
export type TradeItems = {
    giveItems: CategoryInventoryMap;
    receiveItems: CategoryInventoryMap;
};
