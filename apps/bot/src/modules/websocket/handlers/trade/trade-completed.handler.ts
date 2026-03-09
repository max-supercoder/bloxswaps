import { BotTradeStatus } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import { TradeTimeoutService } from "../../../trade/trade-timeout.service";
import type { TradeCompletedMessage } from "../../schemas";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

@Injectable()
export class TradeCompletedHandler extends BaseEventHandler<TradeCompletedMessage> {
  readonly eventName = "trade_completed";

  constructor(
    ctx: HandlerContext,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
    private readonly tradeTimeoutService: TradeTimeoutService,
  ) {
    super(ctx);
  }

  async handle(message: TradeCompletedMessage): Promise<void> {
    const { botId } = message;

    try {
      this.log("info", "Trade completed", {
        botId,
        ...(message.userId && { userId: message.userId }),
        ...(message.receivedItems && {
          receivedItems: JSON.stringify(message.receivedItems),
        }),
        ...(message.tradeItems && {
          userItems: JSON.stringify(message.tradeItems.userItems),
          botItems: JSON.stringify(message.tradeItems.botItems),
        }),
      });

      const tradeState = await this.resolveTradeState(botId, message);
      if (!tradeState) return;

      this.tradeTimeoutService.cancelTradeTimeout(tradeState.tradeId);

      await Promise.all([
        this.ctx.tradeService
          .completeBotTrade(tradeState.tradeId, botId)
          .then(() =>
            this.log("info", "Bot trade completed", {
              botId,
              tradeId: String(tradeState.tradeId),
              userId: tradeState.userId,
            }),
          )
          .catch((error: unknown) =>
            this.log("error", "Failed to complete bot trade", {
              botId,
              tradeId: String(tradeState.tradeId),
              error: error instanceof Error ? error.message : String(error),
            }),
          ),
        this.fetchAndUpdateUserInventory(botId, tradeState.robloxUsername),
        this.informIfMoreTrades(tradeState, botId),
      ]);

      this.robloxBlockQueueService.addDelayedBlock(
        Number(tradeState.robloxUserId),
        botId,
      );
    } finally {
      await new Promise((r) => setTimeout(r, 1000));
      this.ctx.gameSessionManager.clearBotTrade(botId);
    }
  }

  /**
   * Resolve trade state: in-memory → botTradeId → snapshot userId → alert.
   */
  private async resolveTradeState(
    botId: string,
    message: TradeCompletedMessage,
  ): Promise<TradeState | null> {
    // 1. In-memory state (happy path)
    const inMemory =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;
    if (inMemory) return inMemory;

    // 2. DB lookup by botTradeId or snapshot userId
    const botTrade = message.botTradeId
      ? await this.ctx.tradeService.getBotTradeById(message.botTradeId)
      : message.userId
        ? await this.ctx.tradeService.getBotTradeByUser(botId, message.userId)
        : null;

    if (!botTrade) {
      this.log(
        "error",
        "CRITICAL: trade_completed with no matching DB record — items may have moved without tracking",
        { botId },
      );
      await this.alertDiscord(
        botId,
        "CRITICAL: Untracked Trade Completion",
        "trade_completed received but no matching trade found in any source. Items may have been deposited/withdrawn without tracking.",
        message,
      );
      return null;
    }

    if (botTrade.status === BotTradeStatus.COMPLETED) {
      this.log("info", "Skipping recovery for already-completed trade", {
        botId,
        botTradeId: String(botTrade.id),
      });
      return null;
    }

    const source = message.botTradeId ? "botTradeId" : "snapshot userId";
    const user = botTrade.trade.user;

    await this.alertDiscord(
      botId,
      `Trade Completion Recovery (${source})`,
      "In-memory state was missing — recovered using message snapshot.",
      message,
      botTrade.id,
      user.robloxUsername,
      user.robloxUserId,
      botTrade.status,
    );

    return {
      tradeId: botTrade.id,
      userId: user.id,
      robloxUserId: user.robloxUserId,
      robloxUsername: user.robloxUsername,
      botItemsAdded: true,
      userItems: message.tradeItems?.userItems ?? [],
      botItems: message.tradeItems?.botItems ?? [],
      expectedItems: [],
      expectedBotItems: [],
      gameData: {},
    };
  }

  private async alertDiscord(
    botId: string,
    title: string,
    description: string,
    message: TradeCompletedMessage,
    botTradeId?: number,
    robloxUsername?: string,
    robloxUserId?: string,
    previousStatus?: string,
  ): Promise<void> {
    const lines = [
      `**${title}**`,
      description,
      `- **Bot ID:** ${botId}`,
      `- **botTradeId:** ${botTradeId ?? message.botTradeId ?? "missing"}`,
    ];
    if (robloxUsername)
      lines.push(`- **User:** ${robloxUsername} (${robloxUserId})`);
    else if (message.userId)
      lines.push(`- **userId (snapshot):** ${message.userId}`);
    if (previousStatus) lines.push(`- **Previous Status:** ${previousStatus}`);
    if (message.tradeItems) lines.push(`- **Snapshot data:** yes`);
    if (message.receivedItems)
      lines.push(
        `- **Received Items:** ${JSON.stringify(message.receivedItems)}`,
      );

    await this.ctx.notificationService.sendDiscordNotification(
      lines.join("\n"),
      TRADE_INTEGRITY_WEBHOOK,
    );
  }

  async validate(message: TradeCompletedMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade completed message");
      return false;
    }
    return true;
  }
}
