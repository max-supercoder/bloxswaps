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
      if (!tradeState) return;

      this.tradeTimeoutService.cancelTradeTimeout(tradeState.tradeId);

      await Promise.all([
        this.ctx.tradeService
          .completeBotTrade(tradeState.tradeId, botId)
          .then(() =>
            this.log("info", "Bot trade completed", {
              botId,
              botTradeId: tradeState.tradeId,
              databaseUserId: tradeState.userId,
              robloxUserId: tradeState.robloxUserId,
              robloxUsername: tradeState.robloxUsername,
            }),
          )
          .catch((error: unknown) =>
            this.log("error", "Failed to complete bot trade", {
              botId,
              botTradeId: tradeState.tradeId,
              databaseUserId: tradeState.userId,
              robloxUserId: tradeState.robloxUserId,
              robloxUsername: tradeState.robloxUsername,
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
   * Resolve trade state: in-memory -> botTradeId -> snapshot userId -> alert.
   */
  private async resolveTradeState(
    botId: string,
    message: TradeCompletedMessage,
  ): Promise<TradeState | null> {
    const inMemory =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;
    if (
      inMemory &&
      (!message.userId || message.userId === inMemory.robloxUserId)
    )
      return inMemory;

    let botTrade: BotTradeWithAllRelations | null = null;
    let resolvedVia: string;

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
    if (!botTrade && message.userId) {
      const candidate = await this.ctx.tradeService.getBotTradeByUser(
        botId,
        message.userId,
      );
      if (candidate && message.tradeItems) {
        if (this.itemsMatch(candidate.items, message.tradeItems)) {
          botTrade = candidate;
          resolvedVia = "userId + items verified";
        } else {
          this.log(
            "warn",
            "userId match but items mismatch - rejecting candidate",
            {
              botId,
              candidateBotTradeId: candidate.id,
              candidateParentTradeId: candidate.trade.id,
              snapshotRobloxUserId: message.userId,
              expectedUserItems: this.formatTradeItems(
                candidate.items
                  .filter((item) => item.tradeRole === TradeRole.USER)
                  .map((item) => ({
                    name: item.itemDetails.inGameName,
                    quantity: item.quantity,
                    category: item.itemDetails.type,
                  })),
              ),
              expectedBotItems: this.formatTradeItems(
                candidate.items
                  .filter((item) => item.tradeRole === TradeRole.APP)
                  .map((item) => ({
                    name: item.itemDetails.inGameName,
                    quantity: item.quantity,
                    category: item.itemDetails.type,
                  })),
              ),
              snapshotUserItems: this.formatTradeItems(
                message.tradeItems.userItems,
              ),
              snapshotBotItems: this.formatTradeItems(
                message.tradeItems.botItems,
              ),
            },
          );
          resolvedVia = "userId + items mismatch";
        }
      } else if (candidate) {
        botTrade = candidate;
        resolvedVia = "userId only (no items to verify)";
      } else {
        resolvedVia = "no match";
      }
    } else {
      resolvedVia = "no identifiers";
    }

    if (!botTrade) {
      this.log(
        "error",
        "CRITICAL: trade_completed with no matching DB record - items may have moved without tracking",
        {
          ...this.buildLogContext({ message }),
          resolvedVia,
        },
      );
      await this.alertDiscord(
        botId,
        "CRITICAL: Untracked Trade Completion",
        `No matching trade found. Resolved via: ${resolvedVia}`,
        message,
      );
      return null;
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
