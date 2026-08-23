import type {
  Bot,
  BotTrade,
  ItemDetails,
  TradeItem as TradeItemModel,
  User,
} from "@bloxswaps/database";
import { BotTradeStatus, TradeRole } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import type { BotTradeWithAllRelations } from "../../../trade/trade.types";
import { TradeTimeoutService } from "../../../trade/trade-timeout.service";
import type { TradeCompletedMessage } from "../../schemas";
import {
  collectItemsToCheck,
  hasAnyMovement,
  verifyTradeSettlement,
} from "../../utils/inventory-verification";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

interface ResolvedCompletedTrade {
  tradeState: TradeState;
  botTrade: BotTradeWithAllRelations;
}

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
    let resolvedTradeId: BotTrade["id"] | undefined;

    try {
      this.log(
        "info",
        "Trade completed",
        this.buildLogContext({
          message,
          tradeState: currentTradeState,
        }),
      );

      const resolved = await this.resolveTradeState(botId, message);
      if (!resolved) {
        resolvedTradeId = message.botTradeId;
        return;
      }
      const { tradeState, botTrade } = resolved;
      resolvedTradeId = tradeState.tradeId;

      this.tradeTimeoutService.cancelTradeTimeout(tradeState.tradeId);
      await this.assertTradeSettlement(botId, tradeState, botTrade, message);

      // Inventory refresh is a display-only side-effect that self-handles its
      // errors — don't hold the per-bot queue slot for its emulator round-trip.
      void this.fetchAndUpdateUserInventory(
        botId,
        tradeState.userId,
        tradeState.robloxUsername,
      );

      try {
        await this.ctx.tradeService.completeBotTrade(tradeState.tradeId, botId);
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

      // The user is credited, so the witness has done its job. Strictly after completeBotTrade.
      this.deleteSettlementJournal(botId, tradeState.tradeId);

      // Diagnostic only — two DB reads, so keep them off the per-bot queue slot.
      void this.informIfMoreTrades(tradeState, botId).catch((error: unknown) =>
        this.log("error", "Failed to inform of more trades", { botId, error }),
      );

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
    botId: Bot["id"],
    message: TradeCompletedMessage,
  ): Promise<ResolvedCompletedTrade | null> {
    const inMemory =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;

    // Only trust in-memory when botTradeId confirms identity
    if (
      inMemory &&
      message.botTradeId != null &&
      inMemory.tradeId === message.botTradeId
    ) {
      if (message.userId && message.userId !== inMemory.robloxUserId) {
        this.log(
          "warn",
          "trade_completed snapshot userId conflicts with active trade, attempting recovery",
          {
            botId,
            activeBotTradeId: inMemory.tradeId,
            activeRobloxUserId: inMemory.robloxUserId,
            snapshotRobloxUserId: message.userId,
          },
        );
      } else {
        const botTrade = await this.ctx.tradeService.getBotTradeById(
          inMemory.tradeId,
        );
        if (!botTrade) {
          await this.alertDiscord(
            botId,
            "CRITICAL: Active Trade Missing During Completion",
            "In-memory trade matched the message botTradeId, but no DB record was found.",
            message,
            inMemory.tradeId,
            inMemory.robloxUsername,
            inMemory.robloxUserId,
          );
          throw new Error(
            `trade_completed for bot ${botId} matched in-memory trade ${inMemory.tradeId}, but the DB record is missing`,
          );
        }
        return { tradeState: inMemory, botTrade };
      }
    }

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
      // Already credited in the same transaction that wrote COMPLETED, so the witness is spent.
      this.deleteSettlementJournal(botId, botTrade.id);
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
      tradeState: {
        tradeId: botTrade.id,
        userId: user.id,
        robloxUserId: user.robloxUserId,
        robloxUsername: user.robloxUsername,
        botItemsAdded: true,
        userItems: message.tradeItems?.userItems ?? [],
        botItems: message.tradeItems?.botItems ?? [],
        expectedItems: [],
        expectedBotItems: [],
        gameData: {
          userInventory: [],
          botInventory: [],
        },
      },
      botTrade,
    };
  }

  private async assertTradeSettlement(
    botId: Bot["id"],
    tradeState: TradeState,
    botTrade: BotTradeWithAllRelations,
    message: TradeCompletedMessage,
  ): Promise<void> {
    const expectedUserItems = this.toTradeItems(botTrade.items, TradeRole.USER);
    const expectedBotItems = this.toTradeItems(botTrade.items, TradeRole.APP);

    const initialBotInventory = tradeState.gameData.botInventory ?? [];

    // A screen-reading bot has no inventory baseline to diff against — it never
    // reads its own stock. Its evidence is the trade window itself, observed on
    // the frame where the partner has accepted and the offer is therefore frozen.
    // If what it saw on both sides matches the leg, the trade is verified; that
    // is a different proof from an inventory diff, but it is a real one, and it
    // beats stranding a leg whose items have already moved.
    if (initialBotInventory.length === 0 && message.tradeItems) {
      if (this.itemsMatch(botTrade.items, message.tradeItems)) {
        this.log("info", "Completion verified from observed trade window", {
          botId,
          parentTradeId: botTrade.trade.id,
          botTradeId: botTrade.id,
          robloxUsername: tradeState.robloxUsername,
          observedUserItems: this.formatTradeItems(
            message.tradeItems.userItems,
          ),
          observedBotItems: this.formatTradeItems(message.tradeItems.botItems),
        });
        return;
      }

      await this.ctx.notificationService.sendDiscordNotification(
        [
          `**CRITICAL: Observed Trade Window Does Not Match Leg**`,
          `- **Bot ID:** ${botId}`,
          `- **Parent Trade ID:** ${botTrade.trade.id}`,
          `- **Bot Trade ID:** ${botTrade.id}`,
          `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
          `- **Expected User Items:** ${this.formatTradeItems(expectedUserItems)}`,
          `- **Expected Bot Items:** ${this.formatTradeItems(expectedBotItems)}`,
          `- **Observed User Items:** ${this.formatTradeItems(message.tradeItems.userItems)}`,
          `- **Observed Bot Items:** ${this.formatTradeItems(message.tradeItems.botItems)}`,
        ].join("\n"),
        TRADE_INTEGRITY_WEBHOOK,
      );
      throw new Error(
        `Observed trade window does not match bot trade ${botTrade.id}`,
      );
    }

    if (initialBotInventory.length === 0) {
      await this.ctx.notificationService.sendDiscordNotification(
        [
          `**CRITICAL: Completion Verification Missing Baseline**`,
          `- **Bot ID:** ${botId}`,
          `- **Parent Trade ID:** ${botTrade.trade.id}`,
          `- **Bot Trade ID:** ${botTrade.id}`,
          `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
          `- **Reason:** Trade settlement could not be verified because the initial bot inventory snapshot was missing.`,
          `- **Snapshot User Items:** ${this.formatTradeItems(message.tradeItems?.userItems ?? [])}`,
          `- **Snapshot Bot Items:** ${this.formatTradeItems(message.tradeItems?.botItems ?? [])}`,
        ].join("\n"),
        TRADE_INTEGRITY_WEBHOOK,
      );
      throw new Error(
        `Missing initial bot inventory snapshot for completion verification on bot trade ${botTrade.id}`,
      );
    }

    const itemsToCheck = collectItemsToCheck(
      expectedUserItems,
      expectedBotItems,
    );
    const response =
      await this.ctx.gameSessionManager.getBotInventoryQuantities(
        botId,
        itemsToCheck,
      );

    if (!response.success || !response.data?.quantities) {
      const errorMessage =
        response.error ?? "Targeted inventory lookup returned no data";
      await this.ctx.notificationService.sendDiscordNotification(
        [
          `**CRITICAL: Completion Verification Failed**`,
          `- **Bot ID:** ${botId}`,
          `- **Parent Trade ID:** ${botTrade.trade.id}`,
          `- **Bot Trade ID:** ${botTrade.id}`,
          `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
          `- **Error:** ${errorMessage}`,
        ].join("\n"),
        TRADE_INTEGRITY_WEBHOOK,
      );
      throw new Error(
        `Inventory verification failed for completed bot trade ${botTrade.id}: ${errorMessage}`,
      );
    }

    const verification = verifyTradeSettlement({
      initialBotInventory,
      currentBotQuantities: response.data.quantities,
      expectedUserItems,
      expectedBotItems,
    });

    this.log("info", "Completion settlement verification result", {
      botId,
      parentTradeId: botTrade.trade.id,
      botTradeId: botTrade.id,
      databaseUserId: tradeState.userId,
      robloxUserId: tradeState.robloxUserId,
      robloxUsername: tradeState.robloxUsername,
      tradeSettled: verification.tradeSettled,
      botReceivedExpectedUserItems:
        verification.details.botReceivedExpectedUserItems,
      botLostExpectedItems: verification.details.botLostExpectedItems,
      userToBotSettled: verification.details.userToBotSettled,
      botToUserSettled: verification.details.botToUserSettled,
      expectedUserItems: this.formatTradeItems(expectedUserItems),
      expectedBotItems: this.formatTradeItems(expectedBotItems),
      currentBotQuantities: JSON.stringify(response.data.quantities),
    });

    if (verification.tradeSettled) return;

    // Verified in-window against a live baseline: nothing moved at all, so the journal entry
    // witnesses nothing and must not be replayed into the credit this block is about to refuse.
    // Partial movement keeps the file — that one needs a human.
    const moved = hasAnyMovement([
      ...verification.details.botReceiptChanges,
      ...verification.details.botLossChanges,
    ]);
    if (!moved) this.deleteSettlementJournal(botId, botTrade.id);

    await this.ctx.notificationService.sendDiscordNotification(
      [
        `**CRITICAL: Suspicious Trade Completion Blocked**`,
        `- **Bot ID:** ${botId}`,
        `- **Parent Trade ID:** ${botTrade.trade.id}`,
        `- **Bot Trade ID:** ${botTrade.id}`,
        `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
        `- **Expected User Items:** ${this.formatTradeItems(expectedUserItems)}`,
        `- **Expected Bot Items:** ${this.formatTradeItems(expectedBotItems)}`,
        `- **Snapshot User Items:** ${this.formatTradeItems(message.tradeItems?.userItems ?? [])}`,
        `- **Snapshot Bot Items:** ${this.formatTradeItems(message.tradeItems?.botItems ?? [])}`,
        `- **Received Items:** ${this.formatTradeItems(message.receivedItems)}`,
        `- **Bot Received Expected User Items:** ${String(verification.details.botReceivedExpectedUserItems)}`,
        `- **Bot Lost Expected Items:** ${String(verification.details.botLostExpectedItems)}`,
      ].join("\n"),
      TRADE_INTEGRITY_WEBHOOK,
    );
    throw new Error(
      `Trade completion verification failed for bot trade ${botTrade.id}`,
    );
  }

  // Fire-and-forget: a failed round-trip just leaves the file for the next replay sweep, which
  // re-resolves it against the DB — it must never fail the completion it follows.
  private deleteSettlementJournal(
    botId: Bot["id"],
    botTradeId: BotTrade["id"],
  ): void {
    void this.ctx.gameSessionManager
      .deleteSettlementJournal(botId, botTradeId)
      .catch((error: unknown) =>
        this.log("warn", "Failed to delete settlement journal", {
          botId,
          botTradeId,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
  }

  private async alertDiscord(
    botId: Bot["id"],
    title: string,
    description: string,
    message: TradeCompletedMessage,
    botTradeId?: BotTrade["id"],
    robloxUsername?: User["robloxUsername"],
    robloxUserId?: User["robloxUserId"],
    previousStatus?: BotTrade["status"],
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
    const itemKey = (
      name: ItemDetails["inGameName"],
      quantity: TradeItemModel["quantity"],
    ) => `${name}:${quantity}`;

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
