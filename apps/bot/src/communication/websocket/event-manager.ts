import { inventoryService } from "../services/inventory.js";
import { tradeService } from "../services/trade.js";
import { userService } from "../services/user.js";
import { gameSessionManager } from "./game-session-manager.js";
import { EventContext, EventHandler } from "./handlers/base-handler.js";
import { OnConnectHandler } from "./handlers/connection/index.js";
import { UpdateItemDetailsHandler } from "./handlers/inventory/update-item-details.js";
import { PlayerJoinedHandler, PlayerLeftHandler } from "./handlers/player/index.js";
import {
  TradeAcceptRequestedHandler,
  TradeCancelledHandler,
  TradeCompletedHandler,
  TradeStartedHandler,
  TradeUpdatedHandler,
} from "./handlers/trade/index.js";
import { EventType, WebSocketMessage } from "./schemas/index.js";

/**
 * Modern Event Manager
 * Clean, scalable event handling system with categorized handlers
 */
export class EventManager {
  private handlers = new Map<EventType, EventHandler>();

  constructor() {
    this.registerHandlers();
  }

  /**
   * Register all event handlers
   */
  private registerHandlers(): void {
    // Connection events
    this.registerHandler("on_connect", new OnConnectHandler());

    // Trade events
    this.registerHandler("trade_started", new TradeStartedHandler());
    this.registerHandler("trade_updated", new TradeUpdatedHandler());
    this.registerHandler("trade_accept_requested", new TradeAcceptRequestedHandler());
    this.registerHandler("trade_completed", new TradeCompletedHandler());
    this.registerHandler("trade_cancelled", new TradeCancelledHandler());

    // Player events
    this.registerHandler("player_joined", new PlayerJoinedHandler());
    this.registerHandler("player_left", new PlayerLeftHandler());

    // Inventory events
    this.registerHandler("update_item_details", new UpdateItemDetailsHandler());

    console.log(`[EVENT_MANAGER] Registered ${this.handlers.size} event handlers`);
  }

  /**
   * Register a single event handler
   */
  private registerHandler(eventType: EventType, handler: EventHandler): void {
    this.handlers.set(eventType, handler);
  }

  /**
   * Handle an incoming WebSocket event
   */
  async handleEvent(
    eventType: EventType,
    message: WebSocketMessage,
    context: Omit<
      EventContext,
      "tradeService" | "inventoryService" | "userService" | "gameSessionManager"
    >,
  ): Promise<boolean> {
    const handler = this.handlers.get(eventType);

    if (!handler) {
      console.warn(`[EVENT_MANAGER] No handler found for event type: ${eventType}`);
      return false;
    }

    try {
      // Create full context with services
      const fullContext: EventContext = {
        ...context,
        tradeService,
        inventoryService,
        userService,
        gameSessionManager,
      };

      // Validate message if handler supports it
      if (handler.validate) {
        const isValid = await handler.validate(message, fullContext);
        if (!isValid) {
          console.warn(`[EVENT_MANAGER] Validation failed for ${eventType}`);
          return false;
        }
      }

      // Handle the event
      await handler.handle(message, fullContext);

      console.log(`[EVENT_MANAGER] Successfully handled ${eventType} event`);
      return true;
    } catch (error) {
      console.error(`[EVENT_MANAGER] Error handling ${eventType} event:`, error);
      return false;
    }
  }

  /**
   * Get list of registered event types
   */
  getRegisteredEvents(): EventType[] {
    return Array.from(this.handlers.keys());
  }

  /**
   * Check if an event type is supported
   */
  supportsEvent(eventType: string): boolean {
    return this.handlers.has(eventType as EventType);
  }

  /**
   * Get handler for a specific event type
   */
  getHandler(eventType: EventType): EventHandler | undefined {
    return this.handlers.get(eventType);
  }
}

// Export singleton instance
export const eventManager = new EventManager();
