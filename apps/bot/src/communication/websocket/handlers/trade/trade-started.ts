import { Bot, BotTradeStatus, Prisma, TradeRole } from "@bloxswaps/database";
import { botManager, sendFriendRequest } from "../../../../bot-management/index.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import { tradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import { TradeWithAllRelations } from "../../../services/trade.js";
import { TradeStartedMessage } from "../../schemas/index.js";
import { TradeState } from "../../types.js";
import { performFraudCheck } from "../../utils/fraud-detection.js";
import { getDisplayName } from "../../utils/items.js";
import { BaseEventHandler } from "../base-handler.js";

type TradeItemWithDetails = Prisma.TradeItemGetPayload<{
  include: {
    itemDetails: true;
  };
}>;

/**
 * Handles trade initiation events
 */
export class TradeStartedHandler extends BaseEventHandler<TradeStartedMessage> {
  readonly eventName = "trade_started";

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
        this.log("warn", `No active USER_TRADE found for user`, { userId, username });
        await Promise.all([
          this.gameSessionManager.declineTrade(botId),
          this.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

      // check if the bot trade is in progress
      const botTrade = userTrade.botTrades.find((bt) => bt.status === BotTradeStatus.IN_PROGRESS);

      if (botTrade && botTrade.botId !== botId) {
        this.log("error", `No active bot trade found for bot`, {
          botId,
          userId,
          username,
          botTrade,
        });

        const nextBot = await botManager.db.getBotById(botTrade.botId);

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
          this.gameSessionManager.declineTrade(botId),
          this.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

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
        this.log("warn", `Fraud detected`, { botId, userId, username, reason, newBalance });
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
        this.log("warn", `Next pending bot is not the current bot`, {
          botId,
          nextPendingBotId: nextPending.botId,
        });
        const nextBot = await botManager.db.getBotById(nextPending.botId);
        const nextBotName = nextBot?.name || "the next bot";
        await this.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.GENERAL_MESSAGE,
          nextBotName,
          "is next. Please trade with this bot first.",
        );
        await Promise.all([
          this.gameSessionManager.declineTrade(botId),
          this.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

      // check if there's already a trade state for this bot
      const currentTradeState = this.gameSessionManager.getBotState(botId)?.currentTrade;
      if (currentTradeState) {
        this.log("warn", `Trade already started for bot`, {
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
        gameData,
      };

      this.gameSessionManager.setBotTrade(botId, tradeState);

      // Validate user has required items
      const userInventory = gameData?.userInventory || [];
      const userMissingItems = tradeState.expectedItems.filter((expectedItem) => {
        console.log("expectedItem", expectedItem);
        const userQuantity =
          userInventory.find(
            (i) => i.inGameName === expectedItem.name && i.type === expectedItem.category,
          )?.quantity || 0;
        return userQuantity < expectedItem.quantity;
      });

      if (userMissingItems.length > 0) {
        await this.handleMissingItems(botId, userTrade, userMissingItems);
        return;
      }

      // Validate bot has required items before adding them to trade
      const botItemsToReceive = botTrade.items.filter((item) => item.tradeRole === TradeRole.APP);
      if (botItemsToReceive.length > 0) {
        const botInventory = gameData?.botInventory || [];

        const botMissingItems = botItemsToReceive.filter((item) => {
          const botQuantity =
            botInventory.find(
              (i) =>
                i.inGameName === item.itemDetails.inGameName && i.type === item.itemDetails.type,
            )?.quantity || 0;

          return botQuantity < item.quantity;
        });

        if (botMissingItems.length > 0) {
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
    missingItems: any[],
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

    this.log("warn", `Bot missing required items for trade`, {
      botId: bot.id,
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
}
