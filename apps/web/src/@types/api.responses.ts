import { Bot, Trade, TradeItem, TradeRole, User } from '@packages/database/index';
import { Decimal } from 'decimal.js';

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
  buyPrice: Decimal;
  sellPrice: Decimal;
  marketPrice: Decimal;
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

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

// Use Bot type from Prisma, but select only what we need
export type BotResponse = Pick<Bot, 'id' | 'linkCode' | 'name'> & {
  avatar?: string;
};

// Use Prisma's Trade type with items included
export type TradeWithItems = Trade & {
  items: (TradeItem & {
    tradeRole: TradeRole;
    itemDetails: ItemDetails;
  })[];
};

export interface TradeWithBotResponse {
  trade: TradeWithItems | null;
  bot: BotResponse;
}

export type ActiveTradeResponse = TradeWithBotResponse | null;

export type SessionResponse = {
  user: Omit<User, 'siteBalance'> & { siteBalance: Decimal };
  expires: string; // Convertable to Date
};
export type UserInventoryResponse = InventoryItem[];

export type SiteInventoryResponse = InventoryItem[];

export type TradeResponse = TradeWithBotResponse;

export type InventoryRequestResponse = {
  success: boolean;
  message?: string;
  data: boolean;
};

export type ActiveTradeApiResponse = ApiResponse<ActiveTradeResponse>;
export type SessionApiResponse = ApiResponse<SessionResponse>;
export type UserInventoryApiResponse = ApiResponse<UserInventoryResponse>;
export type SiteInventoryApiResponse = ApiResponse<SiteInventoryResponse>;
export type TradeApiResponse = ApiResponse<TradeResponse>;
export type InventoryRequestApiResponse = ApiResponse<InventoryRequestResponse>;
