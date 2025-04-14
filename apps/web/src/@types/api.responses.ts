import { SessionResponseDto } from '@api/src/modules/auth/dto/session-response.dto';
import { InventoryRequestResponseDto } from '@api/src/modules/inventory/dto/inventory-request-response.dto';
import { InventoryResponseDto } from '@api/src/modules/inventory/dto/inventory-response.dto';
import { ItemResponseDto } from '@api/src/modules/item/dto/item-response.dto';
import { TradeResponseBotDto } from '@api/src/modules/trade/dto/create-trade-response.dto';
import { DetailedTradeResponseDto } from '@api/src/modules/trade/dto/get-trade-response.dto';
import { UserBalanceResponseDto } from '@api/src/modules/user/dto/user-balance-response.dto';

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
export type UserInventoryItem = InventoryResponseDto;

export type SiteInventoryResponse = InventoryItem[];

export type TradeResponse = DetailedTradeResponseDto;

export type ItemResponseApiResponse = ApiResponse<InventoryItem[]>;

export type ActiveTradeApiResponse = ApiResponse<TradeResponse>;
export type SessionApiResponse = ApiResponse<SessionResponse>;
export type UserInventoryApiResponse = ApiResponse<UserInventoryItem[]>;
export type SiteInventoryApiResponse = ApiResponse<SiteInventoryResponse>;
export type TradeApiResponse = ApiResponse<TradeResponse>;
export type InventoryRequestApiResponse = ApiResponse<InventoryRequestResponseDto>;
export type UserBalanceApiResponse = ApiResponse<UserBalanceResponseDto>;
