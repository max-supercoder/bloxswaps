import { BotTradeStatus, TradeRole } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import type { BotTradeWithAllRelations } from "../../../trade/trade.types";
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
    const currentTradeState =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;
    let resolvedTradeId: number | undefined;

    try {
      this.log(
        "info",
        "Trade completed",
        this.buildLogContext({
          message,
          tradeState: currentTradeState,
        }),
      );

      const tradeState = await this.resolveTradeState(botId, message);
      if (!tradeState) {
        resolvedTradeId = message.botTradeId;
        return;
      }
      resolvedTradeId = tradeState.tradeId;

      this.tradeTimeoutService.cancelTradeTimeout(tradeState.tradeId);

      // completeBotTrade must finish before informIfMoreTrades — the user
      // should not be told to proceed until the DB confirms completion.
      // Inventory fetch is independent and can run in parallel.
      try {
        await Promise.all([
          this.fetchAndUpdateUserInventory(botId, tradeState.robloxUsername),
          this.ctx.tradeService.completeBotTrade(tradeState.tradeId, botId),
        ]);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        await this.ctx.notificationService.sendDiscordNotification(
          [
            `**CRITICAL: completeBotTrade Failed — Items Moved Without DB Settlement**`,
            `- **Bot ID:** ${botId}`,
            `- **Bot Trade ID:** ${tradeState.tradeId}`,
            `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
            `- **Error:** ${errorMessage}`,
          ].join("\n"),
          TRADE_INTEGRITY_WEBHOOK,
        );
        throw error;
      }

      this.log("info", "Bot trade completed", {
        botId,
        botTradeId: tradeState.tradeId,
        databaseUserId: tradeState.userId,
        robloxUserId: tradeState.robloxUserId,
        robloxUsername: tradeState.robloxUsername,
      });

      await this.informIfMoreTrades(tradeState, botId);

      this.robloxBlockQueueService.addDelayedBlock(
        Number(tradeState.robloxUserId),
        botId,
      );
    } finally {
      const clearId = resolvedTradeId ?? message.botTradeId;
      if (clearId != null)
        this.ctx.gameSessionManager.clearBotTrade(botId, clearId);
    }
  }

  /**
   * Resolve trade state: in-memory -> botTradeId -> snapshot userId -> alert.
   */
  private async resolveTradeState(
    botId: string,
    message: TradeCompletedMessage,
  ): Promise<TradeState | null> {
    const inMemory =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;

    // Only trust in-memory when botTradeId confirms identity
    if (
      inMemory &&
      message.botTradeId != null &&
      inMemory.tradeId === message.botTradeId
    )
      return inMemory;

    // No botTradeId or mismatch — fall back to DB recovery
    let botTrade: BotTradeWithAllRelations | null = null;
    let resolvedVia = "no identifiers";

    if (message.botTradeId) {
      const candidate = await this.ctx.tradeService.getBotTradeById(
        message.botTradeId,
      );
      if (
        candidate &&
        (!message.userId ||
          candidate.trade.user.robloxUserId === message.userId)
      ) {
        botTrade = candidate;
        resolvedVia = "botTradeId";
      } else {
        resolvedVia = candidate
          ? "botTradeId user mismatch"
          : "botTradeId not found";
      }
    }
    if (!botTrade && message.userId && message.tradeItems) {
      const candidates = await this.ctx.tradeService.getBotTradesByUser(
        botId,
        message.userId,
      );
      const tradeItems = message.tradeItems;
      const matches = candidates.filter((c) =>
        this.itemsMatch(c.items, tradeItems),
      );
      if (matches.length === 1) {
        botTrade = matches[0];
        resolvedVia = "userId + items verified (single match)";
      } else if (matches.length > 1) {
        resolvedVia = `userId + items ambiguous (${matches.length} matches)`;
      } else if (candidates.length > 0) {
        this.log("warn", "userId match but items mismatch on all candidates", {
          botId,
          candidateCount: candidates.length,
          snapshotRobloxUserId: message.userId,
          snapshotUserItems: this.formatTradeItems(
            message.tradeItems.userItems,
          ),
          snapshotBotItems: this.formatTradeItems(message.tradeItems.botItems),
        });
        resolvedVia = "userId + items mismatch";
      } else {
        resolvedVia = "no match";
      }
    } else if (!botTrade) {
      resolvedVia = message.userId ? "no items to verify" : "no identifiers";
    }

    if (!botTrade) {
      await this.alertDiscord(
        botId,
        "CRITICAL: Untracked Trade Completion",
        `No matching trade found. Resolved via: ${resolvedVia}`,
        message,
      );
      throw new Error(
        `trade_completed with no matching DB record for bot ${botId} - items may have moved without tracking (resolved via: ${resolvedVia})`,
      );
    }

    if (botTrade.status === BotTradeStatus.COMPLETED) {
      const user = botTrade.trade.user;
      this.log("info", "Skipping recovery for already-completed trade", {
        botId,
        parentTradeId: botTrade.trade.id,
        botTradeId: botTrade.id,
        resolvedVia,
        robloxUserId: user.robloxUserId,
        robloxUsername: user.robloxUsername,
      });
      await this.alertDiscord(
        botId,
        "Trade Already Completed (no-op)",
        `Resolved via: ${resolvedVia}. Trade was already completed - skipping.`,
        message,
        botTrade.id,
        user.robloxUsername,
        user.robloxUserId,
        botTrade.status,
      );
      return null;
    }

    const user = botTrade.trade.user;

    this.log("info", "Recovered trade context for completion", {
      botId,
      parentTradeId: botTrade.trade.id,
      botTradeId: botTrade.id,
      resolvedVia,
      databaseUserId: user.id,
      robloxUserId: user.robloxUserId,
      robloxUsername: user.robloxUsername,
    });

    await this.alertDiscord(
      botId,
      `Trade Completion Recovery (${resolvedVia})`,
      "In-memory state was missing - recovered using message snapshot.",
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
      `- **Resolved botTradeId:** ${botTradeId ?? message.botTradeId ?? "missing"}`,
    ];

    if (message.botTradeId)
      lines.push(`- **Message botTradeId:** ${message.botTradeId}`);
    if (robloxUsername)
      lines.push(`- **User:** ${robloxUsername} (${robloxUserId})`);
    else if (message.userId)
      lines.push(`- **userId (snapshot):** ${message.userId}`);
    if (previousStatus) lines.push(`- **Previous Status:** ${previousStatus}`);
    this.appendSnapshotItems(lines, message);
    lines.push(
      `- **Received Items:** ${this.formatTradeItems(message.receivedItems)}`,
    );

    await this.ctx.notificationService.sendDiscordNotification(
      lines.join("\n"),
      TRADE_INTEGRITY_WEBHOOK,
    );
  }

  private appendSnapshotItems(
    lines: string[],
    message: TradeCompletedMessage,
  ): void {
    if (!message.tradeItems) {
      lines.push(`- **Snapshot Items:** missing`);
      return;
    }

    lines.push(
      `- **Snapshot User Items:** ${this.formatTradeItems(message.tradeItems.userItems)}`,
    );
    lines.push(
      `- **Snapshot Bot Items:** ${this.formatTradeItems(message.tradeItems.botItems)}`,
    );
  }

  private itemsMatch(
    dbItems: BotTradeWithAllRelations["items"],
    messageItems: NonNullable<TradeCompletedMessage["tradeItems"]>,
  ): boolean {
    const itemKey = (name: string, quantity: number) => `${name}:${quantity}`;

    const dbUserItems = new Set(
      dbItems
        .filter((item) => item.tradeRole === TradeRole.USER)
        .map((item) => itemKey(item.itemDetails.inGameName, item.quantity)),
    );
    const dbBotItems = new Set(
      dbItems
        .filter((item) => item.tradeRole === TradeRole.APP)
        .map((item) => itemKey(item.itemDetails.inGameName, item.quantity)),
    );

    const messageUserItems = new Set(
      messageItems.userItems.map((item) => itemKey(item.name, item.quantity)),
    );
    const messageBotItems = new Set(
      messageItems.botItems.map((item) => itemKey(item.name, item.quantity)),
    );

    if (
      dbUserItems.size !== messageUserItems.size ||
      dbBotItems.size !== messageBotItems.size
    )
      return false;
    for (const key of messageUserItems) if (!dbUserItems.has(key)) return false;
    for (const key of messageBotItems) if (!dbBotItems.has(key)) return false;
    return true;
  }

  async validate(message: TradeCompletedMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade completed message");
      return false;
    }
    return true;
  }
}
