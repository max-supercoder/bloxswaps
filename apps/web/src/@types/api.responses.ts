import {
  InventoryItemDetailsResponseDto,
  InventoryRequestResponseDto,
  SessionResponseDto,
  TradeBotResponseDto,
  UserBalanceResponseDto,
} from '@bloxswaps/dto';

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

export type BotResponse = TradeBotResponseDto['bot'];

export type SessionResponse = SessionResponseDto;
export type UserInventoryItem = InventoryItemDetailsResponseDto;

export type SiteInventoryResponse = InventoryItem[];

export type TradeResponse = TradeBotResponseDto;

export type ItemResponseApiResponse = ApiResponse<InventoryItem[]>;

export type ActiveTradeApiResponse = ApiResponse<TradeResponse>;
export type SessionApiResponse = ApiResponse<SessionResponse>;
export type UserInventoryApiResponse = ApiResponse<UserInventoryItem[]>;
export type SiteInventoryApiResponse = ApiResponse<SiteInventoryResponse>;
export type TradeApiResponse = ApiResponse<TradeResponse>;
export type InventoryRequestApiResponse = ApiResponse<InventoryRequestResponseDto>;
export type UserBalanceApiResponse = ApiResponse<UserBalanceResponseDto>;
