import type {
  InventoryRequestResponseDto,
  TradeResponseDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";

export type RealtimeEvent =
  | { type: "trade"; data: TradeResponseDto }
  | { type: "inventory-request"; data: InventoryRequestResponseDto }
  | { type: "balance"; data: UserBalanceResponseDto }
  | { type: "ping"; data: "" };
