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
  userLevel: z.number().optional(),
  userPrestige: z.number().optional(),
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
export const SetBotSchema = BaseMessageSchema.extend({
  type: z.literal('set_bot'),
  id: z.string(),
  authToken: z.string(),
});

export type SetBotMessage = z.infer<typeof SetBotSchema>;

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

export const KickUserSchema = BaseMessageSchema.extend({
  type: z.literal('kick_user'),
  userId: z.string(),
  reason: z.string().optional(),
});

export type KickUserMessage = z.infer<typeof KickUserSchema>;

// Bot state schemas
export const CheckShouldAcceptRequestsSchema = BaseMessageSchema.extend({
  type: z.literal('check_should_accept_requests'),
  botId: z.string(),
});

export type CheckShouldAcceptRequestsMessage = z.infer<typeof CheckShouldAcceptRequestsSchema>;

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

export const TradeDeclinedSchema = BaseMessageSchema.extend({
  type: z.literal('trade_declined'),
  botId: z.string(),
});

export type TradeDeclinedMessage = z.infer<typeof TradeDeclinedSchema>;

// Bot control schemas
export const SetAutoAcceptSchema = BaseMessageSchema.extend({
  type: z.literal('set_auto_accept'),
  botId: z.string(),
  enabled: z.boolean(),
});

export type SetAutoAcceptMessage = z.infer<typeof SetAutoAcceptSchema>;

export const GetBotStatusSchema = BaseMessageSchema.extend({
  type: z.literal('get_bot_status'),
  botId: z.string(),
});

export type GetBotStatusMessage = z.infer<typeof GetBotStatusSchema>;

// Legacy trading decision schemas
export const AcceptTradeRequestSchema = BaseMessageSchema.extend({
  type: z.literal('accept_trade_request'),
  tradeId: z.string(),
  userId: z.string(),
  botId: z.string(),
  gameData: GameDataSchema.optional(),
});

export type AcceptTradeRequestMessage = z.infer<typeof AcceptTradeRequestSchema>;

export const CheckUserTradeSchema = BaseMessageSchema.extend({
  type: z.literal('check_user_trade'),
  tradeId: z.string(),
  userId: z.string(),
  botId: z.string(),
  gameData: GameDataSchema.optional(),
});

export type CheckUserTradeMessage = z.infer<typeof CheckUserTradeSchema>;

export const AddBotItemsSchema = BaseMessageSchema.extend({
  type: z.literal('add_bot_items'),
  tradeId: z.string(),
  userId: z.string(),
  botId: z.string(),
  gameData: GameDataSchema.optional(),
});

export type AddBotItemsMessage = z.infer<typeof AddBotItemsSchema>;

export const ValidateAndAcceptSchema = BaseMessageSchema.extend({
  type: z.literal('validate_and_accept'),
  tradeId: z.string(),
  userId: z.string(),
  botId: z.string(),
  actualItems: z.array(z.any()).optional(),
  gameData: GameDataSchema.optional(),
});

export type ValidateAndAcceptMessage = z.infer<typeof ValidateAndAcceptSchema>;

export const CancelTradeSchema = BaseMessageSchema.extend({
  type: z.literal('cancel_trade'),
  tradeId: z.string(),
  userId: z.string(),
  reason: z.string().optional(),
});

export type CancelTradeMessage = z.infer<typeof CancelTradeSchema>;

// Validation schemas
export const ValidateUserEligibilitySchema = BaseMessageSchema.extend({
  type: z.literal('validate_user_eligibility'),
  userId: z.string(),
  gameData: GameDataSchema.optional(),
});

export type ValidateUserEligibilityMessage = z.infer<typeof ValidateUserEligibilitySchema>;

export const ValidateBotInventorySchema = BaseMessageSchema.extend({
  type: z.literal('validate_bot_inventory'),
  tradeId: z.string(),
  botId: z.string(),
  gameData: GameDataSchema.optional(),
});

export type ValidateBotInventoryMessage = z.infer<typeof ValidateBotInventorySchema>;

export const ValidateUserInventorySchema = BaseMessageSchema.extend({
  type: z.literal('validate_user_inventory'),
  tradeId: z.string(),
  userId: z.string(),
  gameData: GameDataSchema.optional(),
});

export type ValidateUserInventoryMessage = z.infer<typeof ValidateUserInventorySchema>;

export const ValidateTradeItemsSchema = BaseMessageSchema.extend({
  type: z.literal('validate_trade_items'),
  tradeId: z.string(),
  actualItems: z.array(z.any()).optional(),
  expectedItems: z.array(z.any()),
});

export type ValidateTradeItemsMessage = z.infer<typeof ValidateTradeItemsSchema>;

export const CheckTradeFraudSchema = BaseMessageSchema.extend({
  type: z.literal('check_trade_fraud'),
  tradeId: z.string(),
  userId: z.string(),
});

export type CheckTradeFraudMessage = z.infer<typeof CheckTradeFraudSchema>;

// Inventory schemas
export const UpdateItemDetailsSchema = BaseMessageSchema.extend({
  type: z.literal('update_item_details'),
  items: z.record(z.any()),
});

export type UpdateItemDetailsMessage = z.infer<typeof UpdateItemDetailsSchema>;

export const SetUserInventorySchema = BaseMessageSchema.extend({
  type: z.literal('set_user_inventory'),
  userId: z.string(),
  inventory: z.record(z.object({ quantity: z.number() })),
  kick: z.string().optional(),
});

export type SetUserInventoryMessage = z.infer<typeof SetUserInventorySchema>;

export const SyncBotInventorySchema = BaseMessageSchema.extend({
  type: z.literal('sync_bot_inventory'),
  id: z.string(),
  inventory: z.record(z.object({ quantity: z.number() })),
});

export type SyncBotInventoryMessage = z.infer<typeof SyncBotInventorySchema>;

// User schemas
export const GetUserDataSchema = BaseMessageSchema.extend({
  type: z.literal('get_user_data'),
  userId: z.string(),
});

export type GetUserDataMessage = z.infer<typeof GetUserDataSchema>;

// Bot state schemas
export const BotActionSchema = BaseMessageSchema.extend({
  type: z.literal('bot_action'),
  action: z.string(),
  data: z.record(z.any()).optional(),
});

export type BotActionMessage = z.infer<typeof BotActionSchema>;

// Logging schemas
export const LogMessageSchema = BaseMessageSchema.extend({
  type: z.literal('log'),
  level: z.enum(['info', 'warn', 'error', 'debug']),
  message: z.string(),
  data: z.record(z.any()).optional(),
});

export type LogMessage = z.infer<typeof LogMessageSchema>;

// Union type for all valid message schemas
export const MessageSchema = z.discriminatedUnion('type', [
  SetBotSchema,
  CheckTradeStatusSchema,
  UpdateTradeStatusSchema,
  UserStatusSchema,
  KickUserSchema,
  CheckShouldAcceptRequestsSchema,
  TradeStartedSchema,
  TradeUpdatedSchema,
  TradeAcceptRequestedSchema,
  TradeCompletedSchema,
  TradeDeclinedSchema,
  SetAutoAcceptSchema,
  GetBotStatusSchema,
  AcceptTradeRequestSchema,
  CheckUserTradeSchema,
  AddBotItemsSchema,
  ValidateAndAcceptSchema,
  CancelTradeSchema,
  ValidateUserEligibilitySchema,
  ValidateBotInventorySchema,
  ValidateUserInventorySchema,
  ValidateTradeItemsSchema,
  CheckTradeFraudSchema,
  UpdateItemDetailsSchema,
  SetUserInventorySchema,
  SyncBotInventorySchema,
  GetUserDataSchema,
  BotActionSchema,
  LogMessageSchema,
]);

export type ValidMessage = z.infer<typeof MessageSchema>;

// Schema registry for easy lookup
export const SchemaRegistry = {
  'set_bot': SetBotSchema,
  'check_trade_status': CheckTradeStatusSchema,
  'update_trade_status': UpdateTradeStatusSchema,
  'user_status': UserStatusSchema,
  'kick_user': KickUserSchema,
  'check_should_accept_requests': CheckShouldAcceptRequestsSchema,
  'trade_started': TradeStartedSchema,
  'trade_updated': TradeUpdatedSchema,
  'trade_accept_requested': TradeAcceptRequestedSchema,
  'trade_completed': TradeCompletedSchema,
  'trade_declined': TradeDeclinedSchema,
  'set_auto_accept': SetAutoAcceptSchema,
  'get_bot_status': GetBotStatusSchema,
  'accept_trade_request': AcceptTradeRequestSchema,
  'check_user_trade': CheckUserTradeSchema,
  'add_bot_items': AddBotItemsSchema,
  'validate_and_accept': ValidateAndAcceptSchema,
  'cancel_trade': CancelTradeSchema,
  'validate_user_eligibility': ValidateUserEligibilitySchema,
  'validate_bot_inventory': ValidateBotInventorySchema,
  'validate_user_inventory': ValidateUserInventorySchema,
  'validate_trade_items': ValidateTradeItemsSchema,
  'check_trade_fraud': CheckTradeFraudSchema,
  'update_item_details': UpdateItemDetailsSchema,
  'set_user_inventory': SetUserInventorySchema,
  'sync_bot_inventory': SyncBotInventorySchema,
  'get_user_data': GetUserDataSchema,
  'bot_action': BotActionSchema,
  'log': LogMessageSchema,
} as const;

export type MessageType = keyof typeof SchemaRegistry; 