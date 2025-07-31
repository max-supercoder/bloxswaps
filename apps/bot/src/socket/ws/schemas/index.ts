import { TradeStatus } from '@bloxswaps/database';
import { z } from 'zod';



// Base message schema that all messages must have
export const BaseMessageSchema = z.object({
  type: z.string(),
  messageId: z.string().optional(),
  timestamp: z.number().optional(),
});

export type BaseMessage = z.infer<typeof BaseMessageSchema>;

// GameData schema that matches the actual Lua data format
export const GameDataSchema = z.object({
  userInventory: z.record(z.number()).optional(), // Record<string, number> from Lua
  botInventory: z.record(z.number()).optional(), // Record<string, number> from Lua
});

export type GameData = z.infer<typeof GameDataSchema>;

// TradeItem schema that matches the internal interface
export const TradeItemSchema = z.object({
  name: z.string(),
  quantity: z.number(),
  category: z.string(),
});

export type TradeItem = z.infer<typeof TradeItemSchema>;

// Auth schemas
export const OnConnectSchema = BaseMessageSchema.extend({
  type: z.literal('on_connect'),
  id: z.string(),
  authToken: z.string(),
});

export type OnConnectMessage = z.infer<typeof OnConnectSchema>;

// Trade schemas
export const CheckTradeStatusSchema = BaseMessageSchema.extend({
  type: z.literal('check_trade_status'),
  tradeId: z.string(),
});

export type CheckTradeStatusMessage = z.infer<typeof CheckTradeStatusSchema>;

export const UpdateTradeStatusSchema = BaseMessageSchema.extend({
  type: z.literal('update_trade_status'),
  tradeId: z.string(),
  userId: z.string(),
  status: z.nativeEnum(TradeStatus),
  reason: z.string().optional(),
});

export type UpdateTradeStatusMessage = z.infer<typeof UpdateTradeStatusSchema>;

// User schemas
export const UserStatusSchema = BaseMessageSchema.extend({
  type: z.literal('user_status'),
  userId: z.string(),
  source: z.string().optional(),
});

export type UserStatusMessage = z.infer<typeof UserStatusSchema>;



// Trade event schemas (from Lua trade-handler.luau)
export const TradeStartedSchema = BaseMessageSchema.extend({
  type: z.literal('trade_started'),
  botId: z.string(),
  userId: z.string(),
  username: z.string(),
  gameData: GameDataSchema,
});

export type TradeStartedMessage = z.infer<typeof TradeStartedSchema>;

export const TradeUpdatedSchema = BaseMessageSchema.extend({
  type: z.literal('trade_updated'),
  botId: z.string(),
  userId: z.string(),
  userItems: z.array(TradeItemSchema),
  gameData: GameDataSchema,
});

export type TradeUpdatedMessage = z.infer<typeof TradeUpdatedSchema>;

export const TradeAcceptRequestedSchema = BaseMessageSchema.extend({
  type: z.literal('trade_accept_requested'),
  botId: z.string(),
  tradeItems: z.object({
    receiveItems: z.array(TradeItemSchema),
    giveItems: z.array(TradeItemSchema),
  }),
});

export type TradeAcceptRequestedMessage = z.infer<typeof TradeAcceptRequestedSchema>;

export const TradeCompletedSchema = BaseMessageSchema.extend({
  type: z.literal('trade_completed'),
  botId: z.string(),
});

export type TradeCompletedMessage = z.infer<typeof TradeCompletedSchema>;

export const TradeCancelledSchema = BaseMessageSchema.extend({
  type: z.literal('trade_cancelled'),
  botId: z.string(),
});

export type TradeCancelledMessage = z.infer<typeof TradeCancelledSchema>;

export const PlayerJoinedSchema = BaseMessageSchema.extend({
  type: z.literal('player_joined'),
  botId: z.string(),
  playerName: z.string(),
  playerId: z.number(),
});

export type PlayerJoinedMessage = z.infer<typeof PlayerJoinedSchema>;

export const PlayerLeftSchema = BaseMessageSchema.extend({
  type: z.literal('player_left'),
  botId: z.string(),
  playerName: z.string(),
  playerId: z.number(),
});

export type PlayerLeftMessage = z.infer<typeof PlayerLeftSchema>;

// Bot action schema (sent from server to bot)
export const BotActionSchema = BaseMessageSchema.extend({
  type: z.literal('bot_action'),
  action: z.string(),
  data: z.record(z.any()).optional(),
});

export type BotActionMessage = z.infer<typeof BotActionSchema>;

// Response schemas for async bot actions
export const BotActionResponseSchema = BaseMessageSchema.extend({
  type: z.literal('bot_action_response'),
  messageId: z.string(),
  botId: z.string(),
  success: z.boolean(),
  data: z.record(z.any()).optional(),
  error: z.string().optional(),
});

export type BotActionResponseMessage = z.infer<typeof BotActionResponseSchema>;

export const TradeResponseSchema = BaseMessageSchema.extend({
  type: z.literal('trade_response'),
  messageId: z.string(),
  success: z.boolean(),
  data: z.record(z.any()).optional(),
  error: z.string().optional(),
});

export type TradeResponseMessage = z.infer<typeof TradeResponseSchema>;

// Union type for all valid message schemas
export const MessageSchema = z.discriminatedUnion('type', [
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
]);

export type ValidMessage = z.infer<typeof MessageSchema>;


// Schema registry for easy lookup
export const SchemaRegistry = {
  'on_connect': OnConnectSchema,
  'check_trade_status': CheckTradeStatusSchema,
  'update_trade_status': UpdateTradeStatusSchema,
  'user_status': UserStatusSchema,
  'trade_started': TradeStartedSchema,
  'trade_updated': TradeUpdatedSchema,
  'trade_accept_requested': TradeAcceptRequestedSchema,
  'trade_completed': TradeCompletedSchema,
  'trade_cancelled': TradeCancelledSchema,
  'bot_action': BotActionSchema,
  'bot_action_response': BotActionResponseSchema,
  'trade_response': TradeResponseSchema,
  'player_joined': PlayerJoinedSchema,
  'player_left': PlayerLeftSchema,
} as const;

export type EventType = keyof typeof SchemaRegistry; 