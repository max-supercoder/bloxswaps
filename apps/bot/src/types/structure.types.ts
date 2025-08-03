export type TradeItem = {
    name: string;
    quantity: number;
    category: "Weapons" | "Pets";
}

// Trade items grouped by direction
export type TradeItems = {
    giveItems: TradeItem[];
    receiveItems: TradeItem[];
};
