// Re-export base schemas
export * from "./base.js";

// Re-export auth schemas
export * from "./auth.js";

// Re-export trade schemas
export * from "./trade.js";

// Re-export trade status schemas
export * from "./trade-status.js";

// Re-export user schemas
export * from "./user.js";

// Re-export bot schemas
export * from "./bot.js";

// Re-export player schemas
export * from "./player.js";

// Re-export inventory schemas
export * from "./inventory.js";

// Re-export response schemas
export * from "./responses.js";

import { z } from "zod";
import { OnConnectSchema } from "./auth.js";
import { BotActionSchema } from "./bot.js";
import { UpdateItemDetailsSchema } from "./inventory.js";
import { PlayerJoinedSchema, PlayerLeftSchema } from "./player.js";
import { BotActionResponseSchema, TradeResponseSchema } from "./responses.js";
import { CheckTradeStatusSchema, UpdateTradeStatusSchema } from "./trade-status.js";
import {
  TradeAcceptRequestedSchema,
  TradeCancelledSchema,
  TradeCompletedSchema,
  TradeStartedSchema,
  TradeUpdatedSchema,
} from "./trade.js";
import { UserStatusSchema } from "./user.js";

// Union type for all valid message schemas
export const MessageSchema = z.discriminatedUnion("type", [
  OnConnectSchema,
  CheckTradeStatusSchema,
  UpdateTradeStatusSchema,
  UserStatusSchema,
  TradeStartedSchema,
  TradeUpdatedSchema,
  TradeAcceptRequestedSchema,
  TradeCompletedSchema,
  TradeCancelledSchema,
  BotActionSchema,
  BotActionResponseSchema,
  TradeResponseSchema,
  PlayerJoinedSchema,
  PlayerLeftSchema,
  UpdateItemDetailsSchema,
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
  bot_action: BotActionSchema,
  bot_action_response: BotActionResponseSchema,
  trade_response: TradeResponseSchema,
  player_joined: PlayerJoinedSchema,
  player_left: PlayerLeftSchema,
  update_item_details: UpdateItemDetailsSchema,
} as const;

export type EventType = keyof typeof schemaRegistry;
