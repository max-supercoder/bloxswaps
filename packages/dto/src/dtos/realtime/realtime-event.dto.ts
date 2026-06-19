import type { InventoryRequestResponseDto } from "../inventory/inventory-request-response.dto";
import type { TradeResponseDto } from "../trade/trade-response.dto";
import type { UserBalanceResponseDto } from "../user/user-balance-response.dto";

// Data-bearing realtime events the API streams over SSE and the web consumes.
// Transport-level keepalive ("ping") frames are handled by the SSE client, not here.
export type RealtimeEvent =
  | { type: "trade"; data: TradeResponseDto }
  | { type: "inventory-request"; data: InventoryRequestResponseDto }
  | { type: "balance"; data: UserBalanceResponseDto };

export const REALTIME_EVENTS = [
  "trade",
  "inventory-request",
  "balance",
] as const satisfies readonly RealtimeEvent["type"][];
