import { BotWebSocket } from '../../../types/connection.types.js';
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

export interface EventHandlerFunction {
  (message: any, context: EventHandlerContext): Promise<void>;
}

export interface EventHandler {
  name: string;
  events: Record<string, EventHandlerFunction>;
}

export interface HandlerRegistry {
  registerHandler: (handler: EventHandler) => void;
  handleEvent: (eventType: string, message: any, context: EventHandlerContext) => Promise<boolean>;
  getRegisteredEvents: () => string[];
}
