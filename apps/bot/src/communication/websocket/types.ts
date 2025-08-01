import { BotWebSocket } from '../../types/connection.types.js';
import { inventoryService } from '../services/inventory.js';
import { tradeService } from '../services/trade.js';
import { KickManager } from './kick.js';
import { EventType, WebSocketMessage } from './schemas/index.js';

export interface EventHandlerContext {
  ws: BotWebSocket;
  senderId: string;
  messageId?: string;
  tradeService: typeof tradeService;
  inventoryService: typeof inventoryService;
  kickManager: KickManager;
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
  handleEvent: (eventType: string, message: WebSocketMessage, context: EventHandlerContext) => Promise<boolean>;
  getRegisteredEvents: () => string[];
}
