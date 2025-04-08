import { ItemResponseDto } from '@api/modules/item/dto/item-response.dto';
import { DetailedTradeResponseDto } from '@api/modules/trade/dto/get-trade-response.dto';
import { Bot, Trade, User } from '@packages/database/index';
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

export type InventoryItem = ItemResponseDto;

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

// Use Bot type from Prisma, but select only what we need
export type BotResponse = Pick<Bot, 'id' | 'linkCode' | 'name' | 'image'>;

// Use Prisma's Trade type with items included
export type TradeWithItems = Trade & {
  items: InventoryItem[];
};

export type SessionResponse = {
  user: Omit<User, 'siteBalance'> & { siteBalance: Decimal };
  expires: string; // Convertable to Date
};
export type UserInventoryResponse = InventoryItem[];

export type SiteInventoryResponse = InventoryItem[];

export type TradeResponse = DetailedTradeResponseDto;

export type InventoryRequestResponse = {
  success: boolean;
  message?: string;
  data: boolean;
};

export type ItemResponseApiResponse = ApiResponse<ItemResponseDto[]>;

export type ActiveTradeApiResponse = ApiResponse<TradeResponse>;
export type SessionApiResponse = ApiResponse<SessionResponse>;
export type UserInventoryApiResponse = ApiResponse<UserInventoryResponse>;
export type SiteInventoryApiResponse = ApiResponse<SiteInventoryResponse>;
export type TradeApiResponse = ApiResponse<TradeResponse>;
export type InventoryRequestApiResponse = ApiResponse<InventoryRequestResponse>;
