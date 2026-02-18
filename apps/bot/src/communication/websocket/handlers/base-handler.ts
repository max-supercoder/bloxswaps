import { type Bot, BotTradeStatus } from "@bloxswaps/database";
import { botManager } from "../../../bot-management/core/bot.manager.js";
import { sendFriendRequest } from "../../../bot-management/index.js";
import { BLOCK_WARN_MESSAGE } from "../../../constants/bot.constants.js";
import { MESSAGE_TYPES } from "../../../constants/messaging.constants.js";
import { BotWebSocket } from "../../../types/connection.types.js";
import { inventoryService } from "../../services/inventory.js";
import { tradeService } from "../../services/trade.js";
import { userService } from "../../services/user.js";
import { gameSessionManager } from "../game-session-manager.js";
import type { TradeState } from "../types.js";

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

  public async updateBotInventory(bot: Bot): Promise<void> {
    const inventoryResponse = await this.gameSessionManager.getUserInventory(bot.id, bot.name);

    if (!inventoryResponse.success) {
      throw new Error(inventoryResponse.error || "Failed to fetch bot inventory from game");
    }

    if (!inventoryResponse.data?.items) {
      throw new Error("Bot inventory response did not include items");
    }

    await this.inventoryService.syncBotInventory({
      id: bot.id,
      name: bot.name,
      items: inventoryResponse.data.items,
      game: "MM2",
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
   * Notifies the user about the next bot trade in their sequence,
   * or informs them the sequence is complete.
   */
  protected async informIfMoreTrades(tradeState: TradeState, botId: Bot["id"]): Promise<void> {
    const updatedTrade = await this.tradeService.getBotTradeById(tradeState.tradeId, true);
    if (!updatedTrade) {
      this.log("error", `Missing updated trade`, { botId, tradeId: tradeState.tradeId });
      return;
    }
    const parentTrade = await this.tradeService.getTradeById(updatedTrade.tradeId, true);
    if (!parentTrade) {
      this.log("error", `Missing parent trade`, { botId, tradeId: updatedTrade.tradeId });
      return;
    }
    const nextPending = parentTrade.botTrades.find(
      (bt) =>
        bt.executionOrder === updatedTrade.executionOrder + 1 &&
        bt.status === BotTradeStatus.IN_PROGRESS,
    );

    this.log("info", `Next pending bot`, { nextPending });

    const username = parentTrade.user.robloxUsername ?? parentTrade.user.robloxDisplayName;

    if (nextPending) {
      const nextBot = await botManager.db.getBotById(nextPending.botId);
      const nextBotName = nextBot?.name || "the next bot";
      await this.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.CHAT_MESSAGE,
        username,
        `The next trade is with ${nextBotName}. Please join that bot next. `,
      );
      sendFriendRequest(nextPending.botId, parentTrade.user.robloxUserId).then(() =>
        this.gameSessionManager
          .sendUserMessage(
            botId,
            MESSAGE_TYPES.CHAT_MESSAGE,
            username,
            `${nextBotName} tried sending you a connection request`,
          )
          .catch((e) => console.error(e)),
      );
    } else {
      await this.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.CHAT_MESSAGE,
        username,
        `The trade sequence is complete. Thank you for using BloxSwaps!`,
      );
    }
    await this.gameSessionManager.sendUserMessage(
      botId,
      MESSAGE_TYPES.CHAT_MESSAGE,
      username,
      BLOCK_WARN_MESSAGE,
    );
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
