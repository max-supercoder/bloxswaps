import { eventManager } from "./event-manager.js";
import { EventType, WebSocketMessage } from "./schemas/index.js";
import { EventHandlerContext } from "./types.js";

/**
 * Modern Event Handler Registry
 * Simplified registry that delegates to the EventManager
 */
class EventHandlerRegistry {
  constructor() {
    console.log(
      `[HANDLER_REGISTRY] Using modern EventManager with ${eventManager.getRegisteredEvents().length} events`,
    );
  }

  /**
   * Handle an incoming event using the modern EventManager
   */
  async handleEvent(
    eventType: string,
    message: WebSocketMessage,
    context: EventHandlerContext,
  ): Promise<boolean> {
    if (!eventManager.supportsEvent(eventType)) {
      console.warn(`[HANDLER_REGISTRY] No handler found for event: ${eventType}`);
      return false;
    }

    try {
      return await eventManager.handleEvent(eventType as EventType, message, {
        ws: context.ws,
        botId: context.senderId,
        messageId: context.messageId,
      });
    } catch (error) {
      console.error(`[HANDLER_REGISTRY] Error handling ${eventType}:`, error);
      return false;
    }
  }

  /**
   * Get all registered event types
   */
  getRegisteredEvents(): string[] {
    return eventManager.getRegisteredEvents();
  }

  /**
   * Legacy compatibility method
   */
  registerHandler(): void {
    console.warn(
      "[HANDLER_REGISTRY] registerHandler is deprecated - handlers are auto-registered in EventManager",
    );
  }
}

export const handlerRegistry = new EventHandlerRegistry();
