import { MessageType, ValidMessage } from '../schemas/index.js';
import { authHandler } from './auth.js';
import { botStateManagerHandler } from './bot-state-handler.js';
import { inventoryHandler } from './inventory.js';
import { tradeHandler } from './trade.js';
import { EventHandler, EventHandlerContext, HandlerRegistry } from './types.js';
import { userHandler } from './user.js';

class EventHandlerRegistry implements HandlerRegistry {
  private handlers: Map<string, EventHandler> = new Map();
  private eventMap: Map<string, EventHandler> = new Map();

  constructor() {
    this.loadHandlers();
  }

  /**
   * Load all handlers and build event mapping
   */
  private loadHandlers(): void {
    const handlers = [
      authHandler,
      userHandler,
      tradeHandler,
      inventoryHandler,
      botStateManagerHandler
    ];

    for (const handler of handlers) {
      this.registerHandler(handler);
    }

    console.log(`[HANDLER_REGISTRY] Loaded ${this.handlers.size} handlers with ${this.eventMap.size} events`);
  }

  /**
   * Register a handler and its events
   */
  registerHandler<T extends ValidMessage>(handler: EventHandler<T>): void {
    this.handlers.set(handler.name, handler as EventHandler);

    // Map each event to its handler
    for (const eventType of Object.keys(handler.events)) {
      if (this.eventMap.has(eventType)) {
        console.warn(`[HANDLER_REGISTRY] Event '${eventType}' is already registered by handler '${this.eventMap.get(eventType)?.name}'. Overriding with '${handler.name}'.`);
      }
      this.eventMap.set(eventType, handler as EventHandler);
    }

    console.log(`[HANDLER_REGISTRY] Registered handler '${handler.name}' with events: ${Object.keys(handler.events).join(', ')}`);
  }

  /**
   * Handle an event by finding the appropriate handler
   */
  async handleEvent(eventType: string, message: ValidMessage, context: EventHandlerContext): Promise<boolean> {
    const handler = this.eventMap.get(eventType);
    if (!handler) {
      console.warn(`[HANDLER_REGISTRY] No handler found for event type: ${eventType}`);
      return false;
    }

    const eventFunction = handler.events[eventType as MessageType];
    if (!eventFunction) {
      console.error(`[HANDLER_REGISTRY] Event function not found for ${eventType} in handler ${handler.name}`);
      return false;
    }

    try {
      await eventFunction(message, context);
      return true;
    } catch (error) {
      console.error(`[HANDLER_REGISTRY] Error handling event ${eventType} with handler ${handler.name}:`, error);
      throw error;
    }
  }

  /**
   * Get all registered event types
   */
  getRegisteredEvents(): string[] {
    return Array.from(this.eventMap.keys());
  }

  /**
   * Get handler for a specific event type
   */
  getHandler(eventType: string): EventHandler | undefined {
    return this.eventMap.get(eventType);
  }

  /**
   * Check if an event type is registered
   */
  hasEvent(eventType: string): boolean {
    return this.eventMap.has(eventType);
  }
}

// Export singleton instance
export const handlerRegistry = new EventHandlerRegistry();
