import { BotWebSocket } from "../../types/connection.types.js";
import { inventoryService } from "../services/inventory.js";
import { tradeService } from "../services/trade.js";
import { EventType, WebSocketMessage } from "./schemas/index.js";

export interface EventHandlerContext {
  ws: BotWebSocket;
  senderId: string;
  messageId?: string;
  tradeService: typeof tradeService;
  inventoryService: typeof inventoryService;
}

// Generic event handler function with proper typing
export interface EventHandlerFunction<T extends WebSocketMessage = WebSocketMessage> {
  (message: T, context: EventHandlerContext): Promise<void>;
}

// Generic event handler with proper typing
export interface EventHandler<T extends WebSocketMessage = WebSocketMessage> {
  name: string;
  events: Record<EventType, EventHandlerFunction<T>>;
}

// Updated handler registry with proper typing
export interface HandlerRegistry {
  registerHandler: <T extends WebSocketMessage>(handler: EventHandler<T>) => void;
  handleEvent: (
    eventType: string,
    message: WebSocketMessage,
    context: EventHandlerContext,
  ) => Promise<boolean>;
  getRegisteredEvents: () => string[];
}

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
  | "accept_trade"
  | "decline_trade"
  | "add_items_to_trade"
  | "remove_items_from_trade"
  | "update_trade"
  | "cancel_trade"
  | "complete_trade"
  | "send_user_message"
  | "get_user_inventory"
  | "get_user_game_data"
  | "update_item_details";

/**
 * Bot action request structure
 */
export interface BotActionRequest extends OutgoingMessage {
  type: "bot_action";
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
  type: "bot_action_response";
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
    action: "get_user_inventory";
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
    action: "add_items_to_trade";
    itemsAdded: number;
    itemsFailed: number;
    totalItems: number;
  };
}
