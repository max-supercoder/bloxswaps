import { SessionResponseDto } from '@api/modules/auth/dto/session-response.dto';
import { ItemResponseDto } from '@api/modules/item/dto/item-response.dto';
import { TradeResponseBotDto } from '@api/modules/trade/dto/create-trade-response.dto';
import { DetailedTradeResponseDto } from '@api/modules/trade/dto/get-trade-response.dto';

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

export type InventoryItem = ItemResponseDto;

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export type BotResponse = TradeResponseBotDto;

export type SessionResponse = SessionResponseDto;
export type UserInventoryResponse = InventoryItem[];

export type SiteInventoryResponse = InventoryItem[];

export type TradeResponse = DetailedTradeResponseDto;

export type InventoryRequestResponse = {
  success: boolean;
  message?: string;
  data: boolean;
};

export type ItemResponseApiResponse = ApiResponse<InventoryItem[]>;

export type ActiveTradeApiResponse = ApiResponse<TradeResponse>;
export type SessionApiResponse = ApiResponse<SessionResponse>;
export type UserInventoryApiResponse = ApiResponse<UserInventoryResponse>;
export type SiteInventoryApiResponse = ApiResponse<SiteInventoryResponse>;
export type TradeApiResponse = ApiResponse<TradeResponse>;
export type InventoryRequestApiResponse = ApiResponse<InventoryRequestResponse>;
