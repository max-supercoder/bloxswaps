import {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
  SessionResponseDto,
  TradeBotResponseDto,
  TradeResponseDto,
  UserBalanceResponseDto,
} from '@bloxswaps/dto';

export type InventoryItem = InventoryItemDetailsResponseDto;

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export type BotResponse = TradeBotResponseDto['tradeBot'];

export type SessionResponse = SessionResponseDto;
export type UserInventoryItem = InventoryItemDetailsResponseDto;

export type SiteInventoryResponse = InventoryItem[];

export type ActiveTradeResponse = TradeBotResponseDto;

export type TradePollResponse = TradeResponseDto;

export type ItemResponseApiResponse = ApiResponse<InventoryItem[]>;

export type CreateTradeApiResponse = ApiResponse<TradeBotResponseDto>;
export type ActiveTradeApiResponse = ApiResponse<ActiveTradeResponse>;
export type SessionApiResponse = ApiResponse<SessionResponse>;
export type UserInventoryApiResponse = ApiResponse<UserInventoryItem[]>;
export type SiteInventoryApiResponse = ApiResponse<SiteInventoryResponse>;
export type TradePollApiResponse = ApiResponse<TradePollResponse>;
export type InventoryRequestApiResponse = ApiResponse<InventoryRequestBotResponseDto>;
export type InventoryRequestPollApiResponse = ApiResponse<InventoryRequestResponseDto>;
export type UserBalanceApiResponse = ApiResponse<UserBalanceResponseDto>;
