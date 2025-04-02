export enum ItemRarity {
  UNIQUE = 'UNIQUE',
  ANCIENT = 'ANCIENT',
  CHROMA = 'CHROMA',
  VINTAGE = 'VINTAGE',
  GODLY = 'GODLY',
  LEGENDARY = 'LEGENDARY',
  RARE = 'RARE',
  UNCOMMON = 'UNCOMMON',
  COMMON = 'COMMON',
  CHRISTMAS = 'CHRISTMAS',
  HALLOWEEN = 'HALLOWEEN',
}

export interface Price {
  buyPrice: number;
  sellPrice: number;
  marketPrice: number;
}

export interface ItemDetails {
  id: string;
  image: string;
  displayName: string;
  chroma: boolean;
  prices: Price[];
  type: string;
  rarity: ItemRarity;
  availableQuantity: number;
  stockLimit: number;
}

export interface InventoryItem {
  id: string;
  quantity: number;
  itemDetails: ItemDetails;
}

export interface UserInventoryItem {
  id: string;
  quantity: number;
  itemDetails: ItemDetails;
}

export type SiteInventoryResponse = { success: boolean; data: InventoryItem[] };

export type UserInventoryResponse = { success: boolean; data: UserInventoryItem[] };
