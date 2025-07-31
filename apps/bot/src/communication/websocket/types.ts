import { EventType, ValidMessage } from '../../socket/ws/schemas/index.js';
import { BotWebSocket } from '../../types/connection.types.js';
import { inventoryService } from '../services/inventory.js';
import { tradeService } from '../services/trade.js';
import { KickManager } from './kick.js';

export interface EventHandlerContext {
  ws: BotWebSocket;
  senderId: string;
  messageId?: string;
  tradeService: typeof tradeService;
  inventoryService: typeof inventoryService;
  kickManager: KickManager;
}

// Generic event handler function with proper typing
export interface EventHandlerFunction<T extends ValidMessage = ValidMessage> {
  (message: T, context: EventHandlerContext): Promise<void>;
}

// Generic event handler with proper typing
export interface EventHandler<T extends ValidMessage = ValidMessage> {
  name: string;
  events: Record<EventType, EventHandlerFunction<T>>;
}

// Updated handler registry with proper typing
export interface HandlerRegistry {
  registerHandler: <T extends ValidMessage>(handler: EventHandler<T>) => void;
  handleEvent: (eventType: string, message: ValidMessage, context: EventHandlerContext) => Promise<boolean>;
  getRegisteredEvents: () => string[];
}
