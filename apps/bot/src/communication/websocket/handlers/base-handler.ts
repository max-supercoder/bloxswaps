import { Bot } from "@bloxswaps/database";
import { BotWebSocket } from "../../../types/connection.types.js";
import { inventoryService } from "../../services/inventory.js";
import { tradeService } from "../../services/trade.js";
import { userService } from "../../services/user.js";
import { gameSessionManager } from "../game-session-manager.js";

/**
 * Context provided to all event handlers
 */
export interface EventContext {
  ws: BotWebSocket;
  botId: string;
  messageId?: string;

  // Services
  tradeService: typeof tradeService;
  inventoryService: typeof inventoryService;
  userService: typeof userService;
  gameSessionManager: typeof gameSessionManager;
}

/**
 * Base interface for all event handlers
 */
/**
 * Abstract base class for event handlers
 * Provides common functionality and structure
 */
export abstract class BaseEventHandler<TMessage = any> {
  abstract readonly eventName: string;
  protected gameSessionManager = gameSessionManager;
  protected tradeService = tradeService;
  protected inventoryService = inventoryService;
  protected userService = userService;

  public async fetchAndUpdateUserInventory(botId: string, username: string) {
    return this.gameSessionManager
      .getUserInventory(botId, username)
      .then((inventoryResponse) => {
        if (inventoryResponse.success && inventoryResponse.data?.items) {
          this.inventoryService.updateUserInventory(username, inventoryResponse.data.items);
        }
      })
      .catch((error) => {
        this.log("error", `Failed to fetch and update user inventory`, {
          botId,
          username,
          error,
        });
      });
  }

  public async updateBotInventory(bot: Bot) {
    this.gameSessionManager.getUserInventory(bot.id, bot.name).then((inventory) => {
      if (inventory.success && inventory.data?.items) {
        this.inventoryService.syncBotInventory({
          id: bot.id,
          name: bot.name,
          items: inventory.data.items,
          game: "MM2",
        });
      }
    });
  }

  /**
   * Main handler method - must be implemented by subclasses
   */
  abstract handle(message: TMessage, ctx?: BotWebSocket): Promise<void>;

  /**
   * Optional validation - override if needed
   */
  async validate(message: TMessage): Promise<boolean> {
    return true;
  }

  /**
   * Helper method for logging
   */
  protected log(level: "info" | "warn" | "error", message: string, data?: any): void {
    const prefix = `[${this.eventName.toUpperCase()}]`;

    switch (level) {
      case "info":
        console.log(`${prefix} ${message}`, data || "");
        break;
      case "warn":
        console.warn(`${prefix} ${message}`, data || "");
        break;
      case "error":
        console.error(`${prefix} ${message}`, data || "");
        break;
    }
  }
}
