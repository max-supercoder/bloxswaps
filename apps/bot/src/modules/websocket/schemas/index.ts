export type { OnConnectMessage } from "./auth";
export type { GameData, TradeItem } from "./base";
export type { DebugLogMessage } from "./debug";
export type { DisconnectModalMessage } from "./disconnect";
export type { UpdateItemDetailsMessage } from "./inventory";
export type { PlayerJoinedMessage, PlayerLeftMessage } from "./player";
export type {
  SettlementCorruptMessage,
  SettlementEntryRef,
  SettlementReplayMessage,
} from "./settlement";
export type {
  TradeAcceptRequestedMessage,
  TradeCancelledMessage,
  TradeCompletedMessage,
  TradeIdTimeoutMessage,
  TradeStartedMessage,
  TradeUpdatedMessage,
} from "./trade";

import { z } from "zod";
import { OnConnectSchema } from "./auth";
import { BotActionSchema } from "./bot";
import { DebugLogSchema } from "./debug";
import { DisconnectModalSchema } from "./disconnect";
import { UpdateItemDetailsSchema } from "./inventory";
import { PlayerJoinedSchema, PlayerLeftSchema } from "./player";
import { BotActionResponseSchema, TradeResponseSchema } from "./responses";
import { SettlementCorruptSchema, SettlementReplaySchema } from "./settlement";
import {
  TradeAcceptRequestedSchema,
  TradeCancelledSchema,
  TradeCompletedSchema,
  TradeIdTimeoutSchema,
  TradeStartedSchema,
  TradeUpdatedSchema,
} from "./trade";
import {
  CheckTradeStatusSchema,
  UpdateTradeStatusSchema,
} from "./trade-status";
import { UserStatusSchema } from "./user";

// Union type for all valid message schemas
const MessageSchema = z.discriminatedUnion("type", [
  OnConnectSchema,
  CheckTradeStatusSchema,
  UpdateTradeStatusSchema,
  UserStatusSchema,
  TradeStartedSchema,
  TradeUpdatedSchema,
  TradeAcceptRequestedSchema,
  TradeCompletedSchema,
  TradeCancelledSchema,
  TradeIdTimeoutSchema,
  SettlementReplaySchema,
  SettlementCorruptSchema,
  BotActionSchema,
  BotActionResponseSchema,
  TradeResponseSchema,
  PlayerJoinedSchema,
  PlayerLeftSchema,
  UpdateItemDetailsSchema,
  DisconnectModalSchema,
  DebugLogSchema,
]);

export type WebSocketMessage = z.infer<typeof MessageSchema>;

// Schema registry for easy lookup
export const schemaRegistry = {
  on_connect: OnConnectSchema,
  check_trade_status: CheckTradeStatusSchema,
  update_trade_status: UpdateTradeStatusSchema,
  user_status: UserStatusSchema,
  trade_started: TradeStartedSchema,
  trade_updated: TradeUpdatedSchema,
  trade_accept_requested: TradeAcceptRequestedSchema,
  trade_completed: TradeCompletedSchema,
  trade_cancelled: TradeCancelledSchema,
  trade_id_timeout: TradeIdTimeoutSchema,
  settlement_replay: SettlementReplaySchema,
  settlement_corrupt: SettlementCorruptSchema,
  bot_action: BotActionSchema,
  bot_action_response: BotActionResponseSchema,
  trade_response: TradeResponseSchema,
  player_joined: PlayerJoinedSchema,
  player_left: PlayerLeftSchema,
  update_item_details: UpdateItemDetailsSchema,
  disconnect_modal: DisconnectModalSchema,
  debug_log: DebugLogSchema,
} as const;

export type EventType = keyof typeof schemaRegistry;
