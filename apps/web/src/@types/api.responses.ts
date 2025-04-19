import { SessionResponseDto } from '@packages/dto/dtos/auth/session-response.dto';
import { InventoryItemDetailsResponseDto } from '@packages/dto/dtos/inventory/inventory-item-details-response.dto';
import { InventoryRequestResponseDto } from '@packages/dto/dtos/inventory/inventory-request-response.dto';
import { TradeResponseDto } from '@packages/dto/dtos/trade/create-trade-response.dto';
import { UserBalanceResponseDto } from '@packages/dto/dtos/user/user-balance-response.dto';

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

export type InventoryItem = InventoryItemDetailsResponseDto;

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export type BotResponse = TradeResponseDto['bot'];

export type SessionResponse = SessionResponseDto;
export type UserInventoryItem = InventoryItemDetailsResponseDto;

export type SiteInventoryResponse = InventoryItem[];

export type TradeResponse = TradeResponseDto;

export type ItemResponseApiResponse = ApiResponse<InventoryItem[]>;

export type ActiveTradeApiResponse = ApiResponse<TradeResponse>;
export type SessionApiResponse = ApiResponse<SessionResponse>;
export type UserInventoryApiResponse = ApiResponse<UserInventoryItem[]>;
export type SiteInventoryApiResponse = ApiResponse<SiteInventoryResponse>;
export type TradeApiResponse = ApiResponse<TradeResponse>;
export type InventoryRequestApiResponse = ApiResponse<InventoryRequestResponseDto>;
export type UserBalanceApiResponse = ApiResponse<UserBalanceResponseDto>;
