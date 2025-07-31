/**
 * Communication Types for Bot-API Communication
 * 
 * SIMPLE COMMUNICATION PATTERN:
 * - messageId: WebSocket async request/response tracking
 * 
 * Since there's no database tracking, we only need messageId for all async operations
 */

// ============================================================================
// CORE COMMUNICATION TYPES
// ============================================================================


// ============================================================================
// MESSAGE STRUCTURES
// ============================================================================

/**
 * Base message structure for all WebSocket communications
 */
export interface BaseMessage {
  /** WebSocket message ID for async communication - ALWAYS present for requests */
  messageId: string;
  /** Bot ID sending/receiving the message */
  botId: string;
  /** Message type */
  type: string;
  /** Timestamp of message creation */
  timestamp: number;
}

/**
 * Generic data payload for messages
 */
export type MessageData = Record<string, unknown> | string | number | boolean | null;

/**
 * Outgoing message from API to Bot
 */
export interface OutgoingMessage extends BaseMessage {
  /** Action to be performed by the bot */
  action?: string;
  /** Data payload for the action */
  data?: MessageData;
  /** Target bot ID (if different from sender) */
  targetBotId?: string;
}

/**
 * Incoming message from Bot to API
 */
export interface IncomingMessage extends BaseMessage {
  /** Success status of the operation */
  success: boolean;
  /** Response data */
  data?: MessageData;
  /** Error message if operation failed */
  error?: string;
}

// ============================================================================
// BOT ACTION TYPES
// ============================================================================

/**
 * Available bot actions
 */
export type BotAction = 
  | 'accept_trade'
  | 'decline_trade' 
  | 'add_items_to_trade'
  | 'remove_items_from_trade'
  | 'update_trade'
  | 'cancel_trade'
  | 'complete_trade'
  | 'send_user_message'
  | 'get_user_inventory'
  | 'get_user_game_data';

/**
 * Bot action request structure
 */
export interface BotActionRequest extends OutgoingMessage {
  type: 'bot_action';
  action: BotAction;
  data?: MessageData;
}

/**
 * Bot action response data
 */
export interface BotActionResponseData {
  action: BotAction;
  [key: string]: unknown;
}

/**
 * Bot action response structure
 */
export interface BotActionResponse extends IncomingMessage {
  type: 'bot_action_response';
  data?: BotActionResponseData;
}

// ============================================================================
// INVENTORY SPECIFIC TYPES
// ============================================================================

/**
 * Get user inventory request parameters
 */
export interface GetUserInventoryParams {
  playerName: string;
  messageId: string; // For WebSocket async communication
}

/**
 * Get user inventory response
 */
export interface GetUserInventoryResponse extends BotActionResponse {
  data: {
    action: 'get_user_inventory';
    inventory?: Record<string, { quantity: number }>;
    playerName: string;
  };
}

// ============================================================================
// TRADE SPECIFIC TYPES
// ============================================================================

/**
 * Trade action response base
 */
export interface TradeActionResponse extends BotActionResponse {
  data: {
    action: BotAction;
    error?: string;
  };
}

/**
 * Add items to trade response
 */
export interface AddItemsToTradeResponse extends BotActionResponse {
  data: {
    action: 'add_items_to_trade';
    itemsAdded: number;
    itemsFailed: number;
    totalItems: number;
  };
}

// ============================================================================
// MESSAGE GENERATION UTILITIES
// ============================================================================

/**
 * Generate a unique message ID for WebSocket communication
 */
export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Create a bot action request message
 * 
 * @param action - The bot action to perform
 * @param data - Action-specific data
 */
export function createBotActionRequest(
  action: BotAction,
  data?: MessageData
): BotActionRequest {
  return {
    messageId: generateMessageId(),
    botId: '', // Will be set by the sender
    type: 'bot_action',
    action,
    data,
    timestamp: Date.now(),
  };
}

/**
 * Create a bot action response message
 */
export function createBotActionResponse(
  originalMessage: BotActionRequest,
  success: boolean,
  responseData?: Record<string, unknown>,
  error?: string
): BotActionResponse {
  return {
    messageId: originalMessage.messageId,
    botId: originalMessage.botId,
    type: 'bot_action_response',
    success,
    data: {
      action: originalMessage.action,
      ...responseData,
    },
    error,
    timestamp: Date.now(),
  };
} 