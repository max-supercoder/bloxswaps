import { z } from "zod";
import { ItemsMapSchema } from "../../schemas/shared/common.schema.js";
import { BotWebSocket } from "../../types/connection.types.js";
import { inventoryService } from "../services/inventory.js";
import { tradeService } from "../services/trade.js";
import { EventType, GameData, WebSocketMessage } from "./schemas/index.js";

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
  | "get_all_players"
  | "update_item_details"
  | "send_trade_request";

export interface TradeState {
  tradeId: number; // this no longer refers to the trade id, but the bot trade id
  userId: string; // this refers to the user id in the database
  robloxUserId: string;
  robloxUsername: string;
  botItemsAdded: boolean;
  userItems: GameTradeItem[];
  botItems: GameTradeItem[];
  expectedItems: GameTradeItem[];
  expectedBotItems: GameTradeItem[];
  gameData: GameData;
}

export interface GameTradeItem {
  name: string;
  quantity: number;
  category: string;
}

/**
 * Bot action request structure
 */
export interface BotActionRequest extends BaseMessage {
  type: "bot_action";
  action: BotAction;
  data?: MessageData;
}

type Player = {
  displayName: string;
  username: string;
  userId: number;
  isLoaded: boolean;
  Level?: number;
  Prestige?: number;
};

type PreciseBotActionPayloads = {
  cancel_trade: {
    executionTime: number;
    error?: string;
  };
  accept_trade: {
    error?: string;
  };
  decline_trade: {
    error?: string;
  };
  add_items_to_trade: {
    itemsAdded: number;
    itemsFailed: number;
    totalItems: number;
  };
  send_user_message: {
    error?: string;
  };
  get_user_inventory: {
    items?: z.infer<typeof ItemsMapSchema>;
    playerName: string;
  };
  get_all_players: {
    players: Player[];
  };
  update_item_details: {
    itemCount: number;
    error?: string;
  };
  send_trade_request: {
    playerName: string;
    error?: string;
  };
};

type GenericBotActionPayloads = {
  [Action in Exclude<BotAction, keyof PreciseBotActionPayloads>]: Record<string, unknown>;
};

export type BotActionResponsePayloadMap = PreciseBotActionPayloads & GenericBotActionPayloads;

export type BotActionResponsePayload<Action extends BotAction> =
  BotActionResponsePayloadMap[Action];

/**
 * Bot action response data
 */
export type BotActionResponseData<Action extends BotAction = BotAction> = {
  action: Action;
} & BotActionResponsePayload<Action>;

/**
 * Bot action response structure
 */
export interface BotActionResponse<Action extends BotAction = BotAction> extends BaseMessage {
  type: "bot_action_response";
  success: boolean;
  data?: BotActionResponseData<Action>;
  error?: string;
}
