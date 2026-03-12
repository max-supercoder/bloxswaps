import type {
  BotTradeResponseDto,
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
  PublicProfileResponseDto,
  SessionResponseDto,
  TradeResponseDto,
  TransactionResponseDto,
  UserBalanceResponseDto,
  UserProfileResponseDto,
  UserResponseDto,
} from "@bloxswaps/dto";

export type InventoryItem = InventoryItemDetailsResponseDto;

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export type BotResponse = BotTradeResponseDto["bot"];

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
export type InventoryRequestApiResponse =
  ApiResponse<InventoryRequestBotResponseDto>;
export type InventoryRequestPollApiResponse =
  ApiResponse<InventoryRequestResponseDto>;
export type UserBalanceApiResponse = ApiResponse<UserBalanceResponseDto>;
export type UserProfileApiResponse = ApiResponse<UserProfileResponseDto>;
export type PublicProfileSettingApiResponse =
  ApiResponse<PublicProfileResponseDto>;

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

// Admin transaction types
export type UserTransactionsResponse = TransactionResponseDto[];
export type UserTransactionsApiResponse = ApiResponse<UserTransactionsResponse>;

// Re-export types for component usage
export type { TradeResponseDto, TransactionResponseDto };
