import type { BotTradeStatus, TradeStatus } from '@bloxswaps/database';
import type {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
  SessionResponseDto,
  TradeBotStepDto,
  TradeResponseDto,
  UserBalanceResponseDto,
  UserResponseDto,
} from '@bloxswaps/dto';

export type InventoryItem = InventoryItemDetailsResponseDto;

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export type BotResponse = TradeBotStepDto['bot'];

export type SessionResponse = SessionResponseDto;
export type UserInventoryItem = InventoryItemDetailsResponseDto;

export type SiteInventoryResponse = InventoryItem[];

export type ActiveTradeResponse = TradeResponseDto;

export type TradePollResponse = TradeResponseDto;

export type TradeHistoryResponse = ApiResponse<TradeResponseDto[]>;

export type ItemResponseApiResponse = ApiResponse<InventoryItem[]>;

export type CreateTradeApiResponse = ApiResponse<TradeResponseDto>;
export type ActiveTradeApiResponse = ApiResponse<ActiveTradeResponse>;
export type SessionApiResponse = ApiResponse<SessionResponse>;
export type UserInventoryApiResponse = ApiResponse<UserInventoryItem[]>;
export type SiteInventoryApiResponse = ApiResponse<SiteInventoryResponse>;
export type TradePollApiResponse = ApiResponse<TradePollResponse>;
export type InventoryRequestApiResponse = ApiResponse<InventoryRequestBotResponseDto>;
export type InventoryRequestPollApiResponse = ApiResponse<InventoryRequestResponseDto>;
export type UserBalanceApiResponse = ApiResponse<UserBalanceResponseDto>;

export interface PassphraseResponse {
  passphrase: string;
}

export interface LoginResponse {
  user: UserResponseDto;
}

export type PassphraseApiResponse = ApiResponse<PassphraseResponse>;
export type LoginApiResponse = ApiResponse<LoginResponse>;

// Admin trade types
export type UserTradesResponse = TradeResponseDto[];
export type UserTradesApiResponse = ApiResponse<UserTradesResponse>;

// Re-export status enums for component usage
export type { BotTradeStatus, TradeBotStepDto, TradeResponseDto, TradeStatus };
