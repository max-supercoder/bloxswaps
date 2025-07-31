/**
 * Simple RPC Message System with Zod Validation at Event Level
 *
 * SIMPLE RPC PATTERN:
 * - type: Message type for routing
 * - messageId: Optional ID for request/response tracking
 * - botId: Bot identifier (required)
 * - data: Message payload
 *
 * Each event type has its own Zod schema for validation
 */

import { z } from 'zod';

// ============================================================================
// BASE RPC SCHEMA
// ============================================================================

/**
 * Base RPC message schema
 */
export const BaseRPCSchema = z.object({
  type: z.string(),
  messageId: z.string().optional(),
  botId: z.string(),
  data: z.any().optional(),
});

export type RPCMessage = z.infer<typeof BaseRPCSchema>;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Generate a unique message ID
 */
export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Create an RPC message
 */
export function createRPCMessage(
  type: string,
  botId: string,
  data?: any,
    messageId?: string
): RPCMessage {
  return {
    type,
    messageId,
    botId,
    data,
  };
}

/**
 * Create an RPC request (with messageId for response tracking)
 */
export function createRPCRequest(
  type: string,
  botId: string,
  data?: any
): RPCMessage {
  return createRPCMessage(type, botId, data, generateMessageId());
}

/**
 * Create an RPC response (using original request's messageId)
 */
export function createRPCResponse(
  originalRequest: RPCMessage,
  responseData?: any
): RPCMessage {
  return createRPCMessage(
    `${originalRequest.type}_response`,
    originalRequest.botId,
    responseData,
    originalRequest.messageId
  );
}

// ============================================================================
// EVENT-SPECIFIC SCHEMAS
// ============================================================================

/**
 * Player joined event
 */
export const PlayerJoinedSchema = BaseRPCSchema.extend({
  type: z.literal('player_joined'),
  data: z.object({
    playerName: z.string(),
    playerId: z.number(),
  }),
});
export type PlayerJoinedMessage = z.infer<typeof PlayerJoinedSchema>;

/**
 * Player left event
 */
export const PlayerLeftSchema = BaseRPCSchema.extend({
  type: z.literal('player_left'),
  data: z.object({
    playerName: z.string(),
    playerId: z.number(),
  }),
});
export type PlayerLeftMessage = z.infer<typeof PlayerLeftSchema>;

/**
 * Get user inventory request
 */
export const GetUserInventoryRequestSchema = BaseRPCSchema.extend({
  type: z.literal('get_user_inventory'),
  messageId: z.string(), // Required for requests
  data: z.object({
    playerName: z.string(),
  }),
});
export type GetUserInventoryRequest = z.infer<typeof GetUserInventoryRequestSchema>;

/**
 * Get user inventory response
 */
export const GetUserInventoryResponseSchema = BaseRPCSchema.extend({
  type: z.literal('get_user_inventory_response'),
  messageId: z.string(), // Required for responses
  data: z.object({
    success: z.boolean(),
    inventory: z.record(z.number()).optional(),
    error: z.string().optional(),
  }),
});
export type GetUserInventoryResponse = z.infer<typeof GetUserInventoryResponseSchema>;

/**
 * Bot action request
 */
export const BotActionRequestSchema = BaseRPCSchema.extend({
  type: z.literal('bot_action'),
  messageId: z.string(), // Required for requests
  data: z.object({
    action: z.enum([
      'accept_trade',
      'decline_trade',
      'add_items_to_trade',
      'remove_items_from_trade',
      'update_trade',
      'cancel_trade',
      'complete_trade',
      'send_user_message',
      'get_user_inventory',
      'get_user_game_data',
    ]),
  }).passthrough(), // Allow additional properties
});
export type BotActionRequest = z.infer<typeof BotActionRequestSchema>;

/**
 * Bot action response
 */
export const BotActionResponseSchema = BaseRPCSchema.extend({
  type: z.literal('bot_action_response'),
  messageId: z.string(), // Required for responses
  data: z.object({
    success: z.boolean(),
    action: z.string(),
    result: z.any().optional(),
    error: z.string().optional(),
  }),
});
export type BotActionResponse = z.infer<typeof BotActionResponseSchema>;

/**
 * User status request
 */
export const UserStatusRequestSchema = BaseRPCSchema.extend({
  type: z.literal('user_status'),
  messageId: z.string(), // Required for requests
  data: z.object({
    userId: z.string(),
  }),
});
export type UserStatusRequest = z.infer<typeof UserStatusRequestSchema>;

/**
 * User status response
 */
export const UserStatusResponseSchema = BaseRPCSchema.extend({
  type: z.literal('user_status_response'),
  messageId: z.string(), // Required for responses
  data: z.object({
    hasTrade: z.boolean(),
    fraud: z.boolean().optional(),
    trade: z.any().optional(),
  }),
});
export type UserStatusResponse = z.infer<typeof UserStatusResponseSchema>;

// ============================================================================
// SCHEMA REGISTRY
// ============================================================================

export const RPCSchemaRegistry = {
  'player_joined': PlayerJoinedSchema,
  'player_left': PlayerLeftSchema,
  'get_user_inventory': GetUserInventoryRequestSchema,
  'get_user_inventory_response': GetUserInventoryResponseSchema,
  'bot_action': BotActionRequestSchema,
  'bot_action_response': BotActionResponseSchema,
  'user_status': UserStatusRequestSchema,
  'user_status_response': UserStatusResponseSchema,
} as const;

export type RPCMessageType = keyof typeof RPCSchemaRegistry;

// ============================================================================
// VALIDATION FUNCTION
// ============================================================================

/**
 * Validate RPC message against its specific schema
 */
export function validateRPCMessage(message: any): RPCMessage {
  const schema = RPCSchemaRegistry[message.type as RPCMessageType];
  if (!schema) {
    throw new Error(`Unknown RPC message type: ${message.type}`);
  }
  return schema.parse(message);
}

// ============================================================================
// SIMPLE HELPER FUNCTIONS (NO LAYERING)
// ============================================================================

/**
 * Create player joined event - DIRECT, NO LAYERING
 */
export function playerJoined(botId: string, playerName: string, playerId: number): PlayerJoinedMessage {
  return {
    type: 'player_joined',
    botId,
    data: { playerName, playerId },
  };
}

/**
 * Create get inventory request - DIRECT, NO LAYERING
 */
export function getInventoryRequest(botId: string, playerName: string): GetUserInventoryRequest {
  return {
    type: 'get_user_inventory',
    messageId: generateMessageId(),
    botId,
    data: { playerName },
  };
}

/**
 * Create get inventory response - DIRECT, NO LAYERING
 */
export function getInventoryResponse(
  originalRequest: GetUserInventoryRequest,
  success: boolean,
  inventory?: Record<string, number>,
  error?: string
): GetUserInventoryResponse {
  return {
    type: 'get_user_inventory_response',
    messageId: originalRequest.messageId,
    botId: originalRequest.botId,
    data: { success, inventory, error },
  };
}

/**
 * Create bot action request - DIRECT, NO LAYERING
 */
export function botActionRequest(
  botId: string,
  action: string,
  actionData?: any
): BotActionRequest {
  return {
    type: 'bot_action',
    messageId: generateMessageId(),
    botId,
    data: { action, ...actionData },
  };
}

/**
 * Create bot action response - DIRECT, NO LAYERING
 */
export function botActionResponse(
  originalRequest: BotActionRequest,
  success: boolean,
  result?: any,
  error?: string
): BotActionResponse {
  return {
    type: 'bot_action_response',
    messageId: originalRequest.messageId,
    botId: originalRequest.botId,
    data: { success, action: originalRequest.data.action, result, error },
  };
}
