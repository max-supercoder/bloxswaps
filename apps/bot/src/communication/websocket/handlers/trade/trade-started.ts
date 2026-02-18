import { type Bot, BotTradeStatus, type Prisma, TradeRole } from "@bloxswaps/database";
import { sendDiscordNotification } from "../../../../bot-management/utils/notify.js";
import { botManager, sendFriendRequest } from "../../../../bot-management/index.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import {
  FRAUD_ALERTS_WEBHOOK,
  INVENTORY_DIAGNOSTICS_WEBHOOK,
} from "../../../../constants/webhook.constants.js";
import { tradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import type { TradeWithAllRelations } from "../../../services/trade.js";
import type { GameData, TradeStartedMessage } from "../../schemas/index.js";
import type { GameTradeItem, TradeState } from "../../types.js";
import { performFraudCheck } from "../../utils/fraud-detection.js";
import { getDisplayName } from "../../utils/items.js";
import { BaseEventHandler } from "../base-handler.js";

type TradeItemWithDetails = Prisma.TradeItemGetPayload<{
  include: {
    itemDetails: true;
  };
}>;

type InventoryItem = NonNullable<GameData["botInventory"]>[number];

/**
 * Handles trade initiation events
 */
export class TradeStartedHandler extends BaseEventHandler<TradeStartedMessage> {
  readonly eventName = "trade_started";
  private readonly inventoryLogPrefix = "[TRADE_STARTED]";

  private normalizeInventoryField(value: string): string {
    return value.trim().toLowerCase();
  }

  private getInventoryQuantity(
    inventory: InventoryItem[],
    expectedName: string,
    expectedType: string,
  ): number {
    const normalizedName = this.normalizeInventoryField(expectedName);
    const normalizedType = this.normalizeInventoryField(expectedType);

    return inventory
      .filter(
        (item) =>
          this.normalizeInventoryField(item.inGameName) === normalizedName &&
          this.normalizeInventoryField(item.type) === normalizedType,
      )
      .reduce((total, item) => total + item.quantity, 0);
  }

  private sendInventoryDiagnosticsLog(title: string, details: Record<string, unknown>): void {
    const payload = JSON.stringify(details, null, 2);
    const maxPayloadLength = 3000;
    const truncatedPayload =
      payload.length > maxPayloadLength
        ? `${payload.slice(0, maxPayloadLength)}\n...`
        : payload;

    void sendDiscordNotification(
      `**${this.inventoryLogPrefix} ${title}**\n\`\`\`json\n${truncatedPayload}\n\`\`\``,
      INVENTORY_DIAGNOSTICS_WEBHOOK,
    );
  }

  private async requestLiveBotInventory(
    bot: Bot,
    tradeId: string,
    username: string,
  ): Promise<InventoryItem[] | undefined> {
    try {
      const inventoryResponse = await this.gameSessionManager.getUserInventory(bot.id, bot.name);

      if (!inventoryResponse.success || !inventoryResponse.data?.items) {
        this.log("info", `Live bot inventory request failed during trade start`, {
          botId: bot.id,
          botName: bot.name,
          tradeId,
          username,
          success: inventoryResponse.success,
          error: inventoryResponse.error,
        });
        this.sendInventoryDiagnosticsLog("Live inventory request failed", {
          botId: bot.id,
          botName: bot.name,
          tradeId,
          username,
          success: inventoryResponse.success,
          error: inventoryResponse.error ?? "missing inventory data",
        });
        return;
      }

      return inventoryResponse.data.items;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      this.log("error", `Error requesting live bot inventory during trade start`, {
        botId: bot.id,
        botName: bot.name,
        tradeId,
        username,
        error,
      });
      this.sendInventoryDiagnosticsLog("Live inventory request threw", {
        botId: bot.id,
        botName: bot.name,
        tradeId,
        username,
        error: errorMessage,
      });
      return;
    }
  }

  async handle(message: TradeStartedMessage): Promise<void> {
    try {
      const { botId, userId, username, gameData } = message;

      const bot = await botManager.db.getBotById(botId);
      if (!bot) {
        this.log("error", `Bot not found`, { botId });
        return;
      }

      // Get user's active trade
      const userTrade = await this.tradeService.getUserTrade(username);

      this.log("info", `Trade started - user trade`, { userTrade });

      if (!userTrade) {
        this.log("info", `No active USER_TRADE found for user`, { userId, username });

        // decline and clear if there's no user trade
        await Promise.all([
          this.gameSessionManager.declineTrade(botId),
          this.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

      // check if the bot trade is in progress
      const botTrade = userTrade.botTrades.find((bt) => bt.status === BotTradeStatus.IN_PROGRESS);

      if (!botTrade) {
        this.log("error", `No active BOT_TRADE found for bot`, {
          botId,
          userId,
          username,
        });
        return;
      }

      const { isFraud, reason, newBalance } = await performFraudCheck(
        botTrade.items,
        userTrade.user.siteBalance,
      );

      if (isFraud) {
        this.log("info", `Fraud detected`, {
          botId,
          botName: bot.name,
          userId,
          username,
          reason,
          newBalance,
        });
        void sendDiscordNotification(
          `**Fraud Detected (Trade Started)**\n` +
            `botId: ${botId}\n` +
            `botName: ${bot.name}\n` +
            `tradeId: ${userTrade.id}\n` +
            `userId: ${userId}\n` +
            `username: ${username}\n` +
            `reason: ${reason}`,
          FRAUD_ALERTS_WEBHOOK,
        );
        await Promise.all([
          this.tradeService.cancelEntireTrade(userTrade.id, reason),
          this.gameSessionManager.declineTrade(botId),
          this.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

      // Enforce execution order: ensure this bot is the next pending in sequence
      const nextPending = userTrade.botTrades
        // sort by execution order
        .sort((a, b) => a.executionOrder - b.executionOrder)
        // find the next pending bot
        .find((bt) => bt.status === BotTradeStatus.IN_PROGRESS);

      if (nextPending && nextPending.botId !== botId) {
        const nextBot = await botManager.db.getBotById(nextPending.botId);

        await Promise.all([
          this.gameSessionManager.sendUserMessage(
            botId,
            MESSAGE_TYPES.CHAT_MESSAGE,
            username,
            `You should be trading with ${nextBot?.name} next, not ${bot.name}. Please trade with the next bot in the sequence.`,
          ),
          sendFriendRequest(botTrade.botId, userId).then(() =>
            this.gameSessionManager
              .sendUserMessage(
                botId,
                MESSAGE_TYPES.CHAT_MESSAGE,
                username,
                `${nextBot?.name} tried sending you a connection request`,
              )
              .catch((e) => console.error(e)),
          ),
          // decline and clear if  they DO HAVE A TRADE but it's the wrong bot
          this.gameSessionManager.declineTrade(botId),
          this.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

      // check if there's already a trade state for this bot
      const currentTradeState = this.gameSessionManager.getBotState(botId)?.currentTrade;
      if (currentTradeState) {
        this.log("info", `Trade already started for bot`, {
          botId,
          tradeId: currentTradeState.tradeId,
        });
        // clear the trade state because we're starting a new trade
        this.log("info", `Clearing trade state for bot`, { currentTradeState });
        this.gameSessionManager.clearBotTrade(botId);
        // we don't decline the trade because we're starting a new trade
      }

      // Create trade state
      const tradeState: TradeState = {
        tradeId: botTrade.id,
        userId: userTrade.user.id,
        robloxUserId: userTrade.user.robloxUserId,
        robloxUsername: username,
        botItemsAdded: false,
        userItems: [],
        botItems: [],
        expectedItems: botTrade.items
          .filter((item) => item.tradeRole === TradeRole.USER)
          .map((item) => ({
            name: item.itemDetails.inGameName,
            quantity: item.quantity,
            category: item.itemDetails.type,
          })),
        expectedBotItems: botTrade.items
          .filter((item) => item.tradeRole === TradeRole.APP)
          .map((item) => ({
            name: item.itemDetails.inGameName,
            quantity: item.quantity,
            category: item.itemDetails.type,
          })),
        gameData,
      };

      this.gameSessionManager.setBotTrade(botId, tradeState);

      // Validate user has required items
      const userInventory = gameData?.userInventory || [];
      const userMissingItems = tradeState.expectedItems.filter((expectedItem) => {
        const userQuantity = this.getInventoryQuantity(
          userInventory,
          expectedItem.name,
          expectedItem.category,
        );
        return userQuantity < expectedItem.quantity;
      });

      if (userMissingItems.length > 0) {
        await this.handleMissingItems(botId, userTrade, userMissingItems);
        return;
      }

      // Validate bot has required items before adding them to trade
      const botItemsToReceive = botTrade.items.filter((item) => item.tradeRole === TradeRole.APP);
      if (botItemsToReceive.length > 0) {
        let botInventory = gameData?.botInventory;

        if (!botInventory || botInventory.length === 0) {
          this.log("info", `Missing bot inventory snapshot in trade_started payload`, {
            botId,
            tradeId: userTrade.id,
            username,
          });

          botInventory = await this.requestLiveBotInventory(bot, userTrade.id, username);

          if (botInventory?.length) {
            this.gameSessionManager.setBotTrade(botId, {
              ...tradeState,
              gameData: {
                ...tradeState.gameData,
                botInventory,
              },
            });
          }
        }

        if (!botInventory || botInventory.length === 0) {
          await this.handleBotInventoryUnavailable(bot, userTrade);
          return;
        }

        const botMissingItems = botItemsToReceive.filter((item) => {
          const botQuantity = this.getInventoryQuantity(
            botInventory,
            item.itemDetails.inGameName,
            item.itemDetails.type,
          );

          return botQuantity < item.quantity;
        });

        if (botMissingItems.length > 0) {
          const missingItemDiagnostics = botMissingItems.map((item) => {
            const expectedName = item.itemDetails.inGameName;
            const expectedType = item.itemDetails.type;

            return {
              expectedName,
              expectedType,
              expectedQuantity: item.quantity,
              matchedQuantity: this.getInventoryQuantity(botInventory, expectedName, expectedType),
              sameNameDifferentType: botInventory.filter(
                (inv) =>
                  this.normalizeInventoryField(inv.inGameName) ===
                    this.normalizeInventoryField(expectedName) &&
                  this.normalizeInventoryField(inv.type) !==
                    this.normalizeInventoryField(expectedType),
              ),
            };
          });

          this.log("info", `Bot inventory mismatch before cancellation`, {
            botId,
            botName: bot.name,
            tradeId: userTrade.id,
            username,
            expectedBotItems: tradeState.expectedBotItems,
            botInventoryCount: botInventory.length,
            botInventorySnapshot: botInventory,
            missingItemDiagnostics,
          });
          this.sendInventoryDiagnosticsLog("Bot inventory mismatch before cancellation", {
            botId,
            botName: bot.name,
            tradeId: userTrade.id,
            username,
            expectedBotItems: tradeState.expectedBotItems,
            botInventoryCount: botInventory.length,
            missingItemDiagnostics,
          });

          await this.handleBotMissingItems(bot, userTrade, botMissingItems);
          return;
        }
      }

      // Add bot items to trade if needed
      if (botTrade.items.filter((item) => item.tradeRole === TradeRole.APP).length > 0) {
        const botItems = botTrade.items
          .filter((item) => item.tradeRole === TradeRole.APP)
          .map((item) => ({
            name: item.itemDetails.inGameName,
            quantity: item.quantity,
            category: item.itemDetails.type,
          }));

        if (!tradeState.botItemsAdded) {
          await Promise.all([
            this.gameSessionManager.addItemsToTrade(botId, botItems),
            this.gameSessionManager.setBotTrade(botId, {
              ...tradeState,
              botItemsAdded: true,
            }),
          ]);
        }
      }

      // Send items needed message
      if (botTrade.items.filter((item) => item.tradeRole === TradeRole.USER).length > 0) {
        const itemsNeeded = botTrade.items
          .filter((item) => item.tradeRole === TradeRole.USER)
          .map((item) => `${item.quantity}x${getDisplayName(item.itemDetails.inGameName)}`)
          .join(", ");

        this.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.ITEMS_NEEDED,
          username,
          itemsNeeded,
        );
      }
      this.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.GENERAL_MESSAGE,
        bot.name,
        "is now busy with a trade.",
      );

      tradeTimeoutService.startTradeTimeout(botTrade.id, tradeState.userId, botId);

      this.log("info", `Trade setup completed`, {
        tradeId: tradeState.tradeId,
        botId,
        userId,
        expectedItems: tradeState.expectedItems.length,
        botItemsAdded: tradeState.botItemsAdded,
      });
    } catch (error) {
      this.log("error", `Error handling trade started event`, { error });
    }
  }

  private async handleMissingItems(
    botId: string,
    userTrade: TradeWithAllRelations,
    missingItems: GameTradeItem[],
  ): Promise<void> {
    const missingItemsText = missingItems
      .map((item) => `${item.quantity}x${getDisplayName(item.name)}`)
      .join(", ");

    await Promise.all([
      this.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.MISSING_ITEMS,
        userTrade.user.robloxUsername,
        missingItemsText,
      ),
      this.tradeService.cancelEntireTrade(userTrade.id, "User missing required items"),
      // decline if they're missing the items they are supposed to give
      this.gameSessionManager.declineTrade(botId),
      this.gameSessionManager.clearBotTrade(botId),
      this.fetchAndUpdateUserInventory(botId, userTrade.user.robloxUsername),
    ]);
  }

  private async handleBotMissingItems(
    bot: Bot,
    userTrade: TradeWithAllRelations,
    missingItems: TradeItemWithDetails[],
  ): Promise<void> {
    const missingItemsText = missingItems
      .map((item) => `${item.quantity}x ${getDisplayName(item.itemDetails.inGameName)}`)
      .join(", ");

    this.log("info", `Bot missing required items for trade`, {
      botId: bot.id,
      botName: bot.name,
      tradeId: userTrade.id,
      missingItems: missingItems.length,
      missingItemsText,
    });

    await Promise.all([
      this.gameSessionManager.sendUserMessage(
        bot.id,
        MESSAGE_TYPES.CHAT_MESSAGE,
        userTrade.user.robloxUsername,
        `Sorry, I'm missing the following items: ${missingItemsText}`,
      ),
      // decline if the bot is missing items
      this.tradeService.cancelEntireTrade(userTrade.id, "Bot missing required items"),
      this.gameSessionManager.declineTrade(bot.id),
      this.gameSessionManager.clearBotTrade(bot.id),
    ]);
    this.updateBotInventory(bot).catch((error) => {
      this.log("error", `Failed to get bot inventory for trade`, {
        botId: bot.id,
        tradeId: userTrade.id,
        error,
      });
    });
  }

  private async handleBotInventoryUnavailable(
    bot: Bot,
    userTrade: TradeWithAllRelations,
  ): Promise<void> {
    this.log("info", `Bot inventory unavailable for trade start validation`, {
      botId: bot.id,
      botName: bot.name,
      tradeId: userTrade.id,
    });
    this.sendInventoryDiagnosticsLog("Bot inventory unavailable for trade start validation", {
      botId: bot.id,
      botName: bot.name,
      tradeId: userTrade.id,
      robloxUsername: userTrade.user.robloxUsername,
    });

    await Promise.all([
      this.gameSessionManager.sendUserMessage(
        bot.id,
        MESSAGE_TYPES.CHAT_MESSAGE,
        userTrade.user.robloxUsername,
        "Sorry, I couldn't verify my inventory right now. Please retry in a moment.",
      ),
      this.tradeService.cancelEntireTrade(userTrade.id, "Bot inventory unavailable"),
      this.gameSessionManager.declineTrade(bot.id),
      this.gameSessionManager.clearBotTrade(bot.id),
    ]);
  }
}
