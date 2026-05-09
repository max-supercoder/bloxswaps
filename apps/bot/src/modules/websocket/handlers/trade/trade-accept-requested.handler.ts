import { type Bot, TradeCancelReason, TradeRole } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants";
import { FRAUD_ALERTS_WEBHOOK } from "../../../../constants/webhook.constants";
import type { BotTradeWithAllRelations } from "../../../trade/trade.types";
import type { TradeAcceptRequestedMessage, TradeItem } from "../../schemas";
import { performFraudCheck } from "../../utils/fraud-detection";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

@Injectable()
export class TradeAcceptRequestedHandler extends BaseEventHandler<TradeAcceptRequestedMessage> {
  readonly eventName = "trade_accept_requested";

  // biome-ignore lint/complexity/noUselessConstructor: Nest needs subclass constructor metadata for DI.
  constructor(ctx: HandlerContext) {
    super(ctx);
  }

  async handle(message: TradeAcceptRequestedMessage): Promise<void> {
    const { botId, tradeItems } = message;
    const currentTradeState =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;
    this.log(
      "info",
      "Trade accept requested",
      this.buildLogContext({
        message,
        tradeState: currentTradeState,
      }),
    );

    const { bot, tradeState, botTrade } = await this.resolveTradeContext(
      botId,
      message.botTradeId,
    );
    this.log("info", "Resolved trade context for accept request", {
      botId,
      parentTradeId: botTrade.trade.id,
      botTradeId: botTrade.id,
      databaseUserId: tradeState.userId,
      robloxUserId: tradeState.robloxUserId,
      robloxUsername: tradeState.robloxUsername,
      expectedUserItems: this.formatTradeItems(
        botTrade.items
          .filter((item) => item.tradeRole === TradeRole.USER)
          .map((item) => ({
            name: item.itemDetails.inGameName,
            quantity: item.quantity,
            category: item.itemDetails.type,
          })),
      ),
      expectedBotItems: this.formatTradeItems(
        botTrade.items
          .filter((item) => item.tradeRole === TradeRole.APP)
          .map((item) => ({
            name: item.itemDetails.inGameName,
            quantity: item.quantity,
            category: item.itemDetails.type,
          })),
      ),
    });
    if (
      await this.notifyItemIssues(
        botId,
        botTrade,
        tradeState,
        tradeItems.userItems || [],
      )
    )
      return;
    await this.assertNoFraud(bot, botTrade, tradeState);
    await this.assertBotItemsMatch(
      botId,
      botTrade,
      tradeState,
      tradeItems.botItems || [],
    );
    this.ctx.gameSessionManager.updateBotState(botId, {
      currentTrade: {
        ...tradeState,
        acceptRequestedAt: Date.now(),
      },
    });
    this.ctx.gameSessionManager.recordTradeEvent(botId, "acceptRequested", {
      tradeId: tradeState.tradeId,
      user: tradeState.robloxUsername,
    });

    await this.ctx.gameSessionManager.acceptTrade(botId);
  }

  async validate(message: TradeAcceptRequestedMessage): Promise<boolean> {
    if (!message.botId || !message.tradeItems) {
      this.log("info", "Missing required fields in trade accept request", {
        hasBotId: String(!!message.botId),
        hasTradeItems: String(!!message.tradeItems),
      });
      return false;
    }
    return true;
  }

  private async resolveTradeContext(botId: string, messageBotTradeId: number) {
    const botState = this.ctx.gameSessionManager.getBotState(botId);
    const bot = await this.ctx.prisma.bot.findUnique({ where: { id: botId } });
    if (!botState?.currentTrade || !bot) {
      await this.rejectTrade(botId, {
        targetUserId: botState?.currentTrade?.robloxUserId,
      });
      throw new Error(`No active trade found for bot ${botId}`);
    }

    const tradeState = botState.currentTrade;

    if (tradeState.tradeId !== messageBotTradeId)
      throw new Error(
        `Stale trade_accept_requested for bot ${botId}: in-memory ${tradeState.tradeId}, message ${messageBotTradeId}`,
      );

    const botTrade = await this.ctx.tradeService.getBotTradeById(
      messageBotTradeId,
      true,
    );
    if (!botTrade) {
      await this.rejectTrade(botId, { targetUserId: tradeState.robloxUserId });
      await this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.TRADE_CANCELLED,
        tradeState.robloxUsername,
      );
      throw new Error(
        `Trade ${tradeState.tradeId} no longer active for bot ${botId}`,
      );
    }

    const parentTrade = await this.ctx.tradeService.getTradeById(
      botTrade.trade.id,
      true,
    );
    if (!parentTrade) {
      await this.rejectTrade(botId, {
        cancelTradeId: botTrade.trade.id,
        cancelReason: TradeCancelReason.PARENT_TRADE_INACTIVE,
        targetUserId: tradeState.robloxUserId,
      });
      throw new Error(
        `Parent trade ${botTrade.trade.id} no longer active for bot ${botId}`,
      );
    }

    return { bot, tradeState, botTrade };
  }

  private async notifyItemIssues(
    botId: string,
    botTrade: BotTradeWithAllRelations,
    tradeState: TradeState,
    userItems: TradeItem[],
  ): Promise<boolean> {
    const expectedUserItems = botTrade.items.filter(
      (item) => item.tradeRole === TradeRole.USER,
    );

    const missingItems = this.findMissingItems(expectedUserItems, userItems);
    if (missingItems) {
      this.log("info", "Items needed to complete the trade", {
        botId,
        parentTradeId: botTrade.trade.id,
        botTradeId: tradeState.tradeId,
        robloxUsername: tradeState.robloxUsername,
        missingItems: this.formatTradeItems(
          missingItems.map((item) => ({
            ...item,
            category: "unknown",
          })),
        ),
      });
      await this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.ITEMS_NEEDED,
        tradeState.robloxUsername,
        this.formatItemList(missingItems),
      );
      return true;
    }

    const extraItems = this.findExtraItems(expectedUserItems, userItems);
    if (extraItems) {
      this.log("info", "Extra items present at accept request", {
        botId,
        parentTradeId: botTrade.trade.id,
        botTradeId: tradeState.tradeId,
        robloxUsername: tradeState.robloxUsername,
        extraItems: this.formatTradeItems(
          extraItems.map((item) => ({
            ...item,
            category: "unknown",
          })),
        ),
      });
      await this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.EXTRA_ITEMS,
        tradeState.robloxUsername,
        this.formatItemList(extraItems),
      );
      return true;
    }

    return false;
  }

  private async assertNoFraud(
    bot: Bot,
    botTrade: BotTradeWithAllRelations,
    tradeState: TradeState,
  ): Promise<void> {
    const { isFraud, reason, newBalance } = await performFraudCheck(
      botTrade.items,
      botTrade.trade.user.siteBalance,
    );
    if (!isFraud) return;

    this.log("info", "Fraud detected", {
      botId: bot.id,
      parentTradeId: botTrade.trade.id,
      botTradeId: botTrade.id,
      botName: bot.name,
      databaseUserId: tradeState.userId,
      robloxUserId: tradeState.robloxUserId,
      robloxUsername: tradeState.robloxUsername,
      reason: reason ?? "unknown",
      newBalance: String(newBalance),
    });
    void this.ctx.notificationService.sendDiscordNotification(
      `**Fraud Detected (Accept Requested)**\n` +
        `botId: ${bot.id}\n` +
        `botName: ${bot.name}\n` +
        `tradeId: ${botTrade.trade.id}\n` +
        `botTradeId: ${botTrade.id}\n` +
        `username: ${tradeState.robloxUsername}\n` +
        `reason: ${reason}`,
      FRAUD_ALERTS_WEBHOOK,
    );
    await this.rejectTrade(bot.id, {
      cancelTradeId: botTrade.trade.id,
      cancelReason: TradeCancelReason.FRAUD_DETECTED,
      targetUserId: tradeState.robloxUserId,
    });
    throw new Error(`Fraud detected for bot ${bot.id}: ${reason}`);
  }

  private async assertBotItemsMatch(
    botId: string,
    botTrade: BotTradeWithAllRelations,
    tradeState: TradeState,
    botItems: TradeItem[],
  ): Promise<void> {
    const expectedBotItems = botTrade.items.filter(
      (item) => item.tradeRole === TradeRole.APP,
    );
    if (!this.hasBotItemsMismatch(botItems, expectedBotItems)) return;

    this.log("warn", "Bot items mismatched at accept request", {
      botId,
      parentTradeId: botTrade.trade.id,
      botTradeId: tradeState.tradeId,
      robloxUsername: tradeState.robloxUsername,
      expectedBotItems: this.formatTradeItems(
        expectedBotItems.map((item) => ({
          name: item.itemDetails.inGameName,
          quantity: item.quantity,
          category: item.itemDetails.type,
        })),
      ),
      observedBotItems: this.formatTradeItems(botItems),
    });

    await this.ctx.gameSessionManager.sendUserMessage(
      botId,
      MESSAGE_TYPES.TRADE_CANCELLED,
      tradeState.robloxUsername,
      "Bot items mismatched",
    );
    await this.rejectTrade(botId, {
      cancelTradeId: botTrade.trade.id,
      cancelReason: TradeCancelReason.BOT_ITEMS_MISMATCHED,
      targetUserId: tradeState.robloxUserId,
    });
    throw new Error(
      `Bot items mismatched for trade ${tradeState.tradeId} on bot ${botId}`,
    );
  }

  private formatItemList(items: { name: string; quantity: number }[]): string {
    return items
      .map(
        (i) =>
          `${i.quantity}x${this.ctx.itemDetailsCache.getDisplayName(i.name)}`,
      )
      .join(", ");
  }

  private findMissingItems(
    expectedItems: BotTradeWithAllRelations["items"],
    userItems: TradeItem[],
  ): { name: string; quantity: number }[] | null {
    const missing = expectedItems
      .map((expected) => {
        const userItem = userItems.find(
          (i) => i.name === expected.itemDetails.inGameName,
        );
        if (userItem && userItem.quantity >= expected.quantity) return null;
        return {
          name: expected.itemDetails.inGameName,
          quantity: expected.quantity - (userItem?.quantity || 0),
        };
      })
      .filter((item) => item !== null);
    return missing.length > 0 ? missing : null;
  }

  private findExtraItems(
    expectedItems: BotTradeWithAllRelations["items"],
    userItems: TradeItem[],
  ): { name: string; quantity: number }[] | null {
    const extras = userItems
      .filter(
        (item) =>
          !expectedItems.some(
            (expected) =>
              expected.itemDetails.inGameName === item.name &&
              expected.quantity === item.quantity,
          ),
      )
      .map((item) => {
        const expectedQuantity = expectedItems.find(
          (expected) =>
            expected.itemDetails.inGameName === item.name &&
            expected.quantity < item.quantity,
        )?.quantity;
        return {
          name: item.name,
          quantity: expectedQuantity
            ? item.quantity - expectedQuantity
            : item.quantity,
        };
      });
    return extras.length > 0 ? extras : null;
  }

  private hasBotItemsMismatch(
    botItems: TradeItem[],
    expectedBotItems: BotTradeWithAllRelations["items"],
  ): boolean {
    return (
      botItems.length !== expectedBotItems.length ||
      botItems.some(
        (item) =>
          !expectedBotItems.some(
            (expected) =>
              expected.itemDetails.inGameName === item.name &&
              expected.quantity === item.quantity,
          ),
      )
    );
  }
}
