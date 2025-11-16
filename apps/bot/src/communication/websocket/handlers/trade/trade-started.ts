import { Bot, BotTradeStatus, Prisma, prisma, TradeRole, TradeStatus } from "@bloxswaps/database";
import { botManager } from "../../../../bot-management/index.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import { tradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import { TradeWithAllRelations } from "../../../services/trade.js";
import { TradeState } from "../../game-session-manager.js";
import { TradeStartedMessage } from "../../schemas/index.js";
import { performFraudCheck } from "../../utils/fraud-detection.js";
import { BaseEventHandler, EventContext } from "../base-handler.js";

type TradeItemWithDetails = Prisma.TradeItemGetPayload<{
  include: {
    itemDetails: true;
  };
}>;

const ALL_ITEM_DETAILS = await prisma.itemDetails.findMany();

/**
 * Handles trade initiation events
 */
export class TradeStartedHandler extends BaseEventHandler<TradeStartedMessage> {
  readonly eventName = "trade_started";

  async handle(message: TradeStartedMessage, context: EventContext): Promise<void> {
    try {
      const { botId, userId, username, gameData } = message;

      const bot = await botManager.db.getBotById(botId);
      if (!bot) {
        this.log("error", `Bot not found`, { botId });
        return;
      }

      // Get user's active trade
      const userTrade = await context.tradeService.getUserTrade(userId);

      this.log("info", `Trade started - user trade`, { userTrade });

      if (!userTrade) {
        this.log("warn", `No active USER_TRADE found for user`, { userId, username });
        await Promise.all([
          context.gameSessionManager.declineTrade(botId),
          context.gameSessionManager.clearBotTrade(botId),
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
          context.gameSessionManager.sendUserMessage(
            botId,
            MESSAGE_TYPES.CHAT_MESSAGE,
            username,
            `You should be trading with ${nextBot?.name} next, not ${bot.name}. Please trade with the next bot in the sequence.`,
          ),
          context.gameSessionManager.declineTrade(botId),
          context.gameSessionManager.clearBotTrade(botId),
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
          context.tradeService.cancelEntireTrade(userTrade.id, reason),
          context.gameSessionManager.declineTrade(botId),
          context.gameSessionManager.clearBotTrade(botId),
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
        await context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.GENERAL_MESSAGE,
          nextBotName,
          "is next. Please trade with this bot first.",
        );
        await Promise.all([
          context.gameSessionManager.declineTrade(botId),
          context.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

      // check if there's already a trade state for this bot
      const currentTradeState = context.gameSessionManager.getBotState(botId)?.currentTrade;
      if (currentTradeState) {
        this.log("warn", `Trade already started for bot`, {
          botId,
          tradeId: currentTradeState.tradeId,
        });
        // clear the trade state because we're starting a new trade
        this.log("info", `Clearing trade state for bot`, { currentTradeState });
        context.gameSessionManager.clearBotTrade(botId);
        // we don't decline the trade because we're starting a new trade
      }

      // Create trade state
      const tradeState: TradeState = {
        tradeId: botTrade.id,
        userId: userTrade.user.id,
        robloxUserId: userTrade.user.robloxUserId,
        robloxUsername: username,
        status: "PENDING",
        startTime: Date.now(),
        lastInteractionTime: Date.now(),
        botItemsAdded: false,
        userItems: [],
        expectedItems: botTrade.items
          .filter((item) => item.tradeRole === TradeRole.USER)
          .map((item) => ({
            name: item.itemDetails.inGameName,
            quantity: item.quantity,
            category: item.itemDetails.type,
          })),
        gameData,
      };

      context.gameSessionManager.setBotTrade(botId, tradeState);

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
        await this.handleMissingItems(botId, userTrade, userMissingItems, context);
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
          await this.handleBotMissingItems(bot, userTrade, botMissingItems, context);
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
            context.gameSessionManager.addItemsToTrade(botId, botItems),
            context.gameSessionManager.setBotTrade(botId, {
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
          .map((item) => `${item.quantity}x${this.getDisplayName(item.itemDetails.inGameName)}`)
          .join(", ");

        context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.ITEMS_NEEDED,
          username,
          itemsNeeded,
        );
      }
      context.gameSessionManager.sendUserMessage(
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
      await this.handleError(error, context);
    }
  }

  private async handleMissingItems(
    botId: string,
    userTrade: TradeWithAllRelations,
    missingItems: any[],
    context: EventContext,
  ): Promise<void> {
    const missingItemsText = missingItems
      .map((item) => `${item.quantity}x${this.getDisplayName(item.name)}`)
      .join(", ");

    await Promise.all([
      context.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.MISSING_ITEMS,
        userTrade.user.robloxUsername,
        missingItemsText,
      ),
      context.tradeService.cancelEntireTrade(userTrade.id, "User missing required items"),
      context.gameSessionManager.declineTrade(botId),
      context.gameSessionManager.clearBotTrade(botId),
      context.gameSessionManager
        .getUserInventory(botId, userTrade.user.robloxUsername)
        .then((response) => {
          if (response.success && response.data?.items) {
            context.inventoryService.updateUserInventory(
              userTrade.user.robloxUserId,
              response.data.items,
            );
          }
        })
        .catch((error) => {
          this.log("error", `Failed to get user inventory for trade`, {
            botId,
            tradeId: userTrade.id,
            error,
          });
        }),
    ]);
  }

  private async handleBotMissingItems(
    bot: Bot,
    userTrade: TradeWithAllRelations,
    missingItems: TradeItemWithDetails[],
    context: EventContext,
  ): Promise<void> {
    const missingItemsText = missingItems
      .map((item) => `${item.quantity}x ${this.getDisplayName(item.itemDetails.inGameName)}`)
      .join(", ");

    this.log("warn", `Bot missing required items for trade`, {
      botId: bot.id,
      tradeId: userTrade.id,
      missingItems: missingItems.length,
      missingItemsText,
    });

    await Promise.all([
      context.gameSessionManager.sendUserMessage(
        bot.id,
        MESSAGE_TYPES.CHAT_MESSAGE,
        userTrade.user.robloxUsername,
        `Sorry, I'm missing the following items: ${missingItemsText}`,
      ),
      context.tradeService.updateTradeStatus({
        id: userTrade.id,
        status: TradeStatus.CANCELLED,
      }),
      context.gameSessionManager.declineTrade(bot.id),
      context.gameSessionManager.clearBotTrade(bot.id),
    ]);

    context.gameSessionManager
      .getUserInventory(bot.id, bot.name)
      .then((inventory) => {
        if (inventory.success && inventory.data?.items) {
          context.inventoryService.syncBotInventory({
            id: bot.id,
            name: bot.name,
            items: inventory.data.items,
            game: "MM2",
          });
        }
      })
      .catch((error) => {
        this.log("error", `Failed to get bot inventory for trade`, {
          botId: bot.id,
          tradeId: userTrade.id,
          error,
        });
      });
  }

  private getDisplayName(inGameName: string): string {
    const itemDetails = ALL_ITEM_DETAILS.find((i) => i.inGameName === inGameName);
    const isChroma = itemDetails?.chroma ? " (Chroma) " : "";
    return (isChroma + itemDetails?.displayName)?.toLowerCase() || inGameName.toLowerCase();
  }
}
