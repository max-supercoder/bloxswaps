import type {
  Bot,
  BotTrade,
  ItemDetails,
  TradeItem as TradeItemModel,
  User,
} from "@bloxswaps/database";
import { BotTradeStatus, TradeRole } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import {
  SETTLEMENT_READ_TIMEOUT_MS,
  stockBaselineKey,
} from "../../../../constants/bot.constants";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import { ItemsMapSchema } from "../../../../schemas/shared/common.schema";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import type { BotTradeWithAllRelations } from "../../../trade/trade.types";
import { TradeTimeoutService } from "../../../trade/trade-timeout.service";
import type { TradeCompletedMessage, TradeItem } from "../../schemas";
import {
  collectItemsToCheck,
  hasAnyMovement,
  quantitiesFor,
  unexplainedLosses,
  verifyTradeSettlement,
} from "../../utils/inventory-verification";
import type { TradeState } from "../../websocket.types";

type InventoryItem = NonNullable<
  TradeState["gameData"]["botInventory"]
>[number];

interface StockBaselines {
  botInventory: InventoryItem[];
  userInventory: InventoryItem[];
}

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

      await this.assertTradeSettlement(botId, tradeState, botTrade, message);
      // Strictly AFTER the settlement check. Cancelled first, every refusal
      // below threw with the leg's only terminator already disarmed: no timeout,
      // no cron sweeps stale legs, and an agent bot writes no settlement journal,
      // so the leg sat IN_PROGRESS until player_left cancelled it uncredited. Left
      // armed, a refusal is just a trade that times out, which is already handled.
      this.tradeTimeoutService.cancelTradeTimeout(tradeState.tradeId);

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
      void this.ctx.redis
        .getClient()
        .del(stockBaselineKey(tradeState.tradeId))
        .catch(() => undefined);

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

    // In-memory first, then the mirror. A completion that arrives after the bot
    // service restarted, or after the leg was re-bound, has no baseline in
    // memory at all - and refusing there strands a leg whose items may already
    // have physically moved, which PLAYER_LEFT then cancels uncredited.
    const baseline = await this.stockBaseline(tradeState, botTrade.id);
    // Only a screen-reading bot may settle unverified: it cannot read its own
    // stock at all, so a missing read means "the lobby bot is not answering",
    // not "this bot is broken". An executor bot reads its own and can replay a
    // refused leg from its settlement journal, so it stays strict.
    const maySettleUnverified = await this.ctx.botService.isScreenReader(botId);

    // What the bot SAW must still match the leg. This is an integrity check on
    // what WOULD have moved, and it is not evidence that anything did: the
    // agent only ever reports an offer this API already approved, so checking
    // it here can only ever agree with itself. Settlement was "verified" that
    // way and a partner who accepted and then declined at ARE YOU SURE closed
    // the window exactly as a settled trade does - the leg was credited while
    // the items had never moved. Settlement is proven below, against stock.
    if (
      message.tradeItems &&
      !this.itemsMatch(botTrade.items, message.tradeItems)
    ) {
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

    if (baseline.length === 0) {
      const reason =
        "no trade_started snapshot of the bot's stock, in memory or mirrored";
      if (maySettleUnverified) {
        await this.alertUnverified(
          botId,
          tradeState,
          botTrade,
          message,
          reason,
        );
        return;
      }
      await this.alertSettlementFailure(
        botId,
        tradeState,
        botTrade,
        message,
        "Completion Verification Missing Baseline",
        reason,
      );
      throw new Error(
        `Missing initial bot inventory snapshot for completion verification on bot trade ${botTrade.id}`,
      );
    }

    const itemsToCheck = collectItemsToCheck(
      expectedUserItems,
      expectedBotItems,
    );
    let quantities: Record<string, number> | null = null;
    let readError = "";
    try {
      quantities = await this.readCurrentStock(
        botId,
        itemsToCheck,
        baseline,
        maySettleUnverified,
      );
    } catch (error) {
      readError = error instanceof Error ? error.message : String(error);
    }

    if (!quantities) {
      const reason = readError || "the bot's stock could not be read";
      if (maySettleUnverified) {
        await this.alertUnverified(
          botId,
          tradeState,
          botTrade,
          message,
          reason,
        );
        return;
      }
      await this.alertSettlementFailure(
        botId,
        tradeState,
        botTrade,
        message,
        "Completion Verification Failed",
        reason,
      );
      throw new Error(
        `Inventory verification failed for completed bot trade ${botTrade.id}: ${reason}`,
      );
    }

    const verification = verifyTradeSettlement({
      initialBotInventory: baseline,
      currentBotQuantities: quantities,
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
      netChanges: JSON.stringify(verification.details.netChanges),
      expectedUserItems: this.formatTradeItems(expectedUserItems),
      expectedBotItems: this.formatTradeItems(expectedBotItems),
      currentBotQuantities: JSON.stringify(quantities),
    });

    if (verification.tradeSettled) return;

    // Verified in-window against a live baseline: nothing moved at all, so the journal entry
    // witnesses nothing and must not be replayed into the credit this block is about to refuse.
    // Partial movement keeps the file - that one needs a human.
    const moved = hasAnyMovement(verification.details.netChanges);
    if (!moved) this.deleteSettlementJournal(botId, botTrade.id);

    await this.alertSettlementFailure(
      botId,
      tradeState,
      botTrade,
      message,
      "Suspicious Trade Completion Blocked",
      `The bot's own stock did not move as this leg requires. Net changes: ${JSON.stringify(verification.details.netChanges)}.`,
    );
    throw new Error(
      `Trade completion verification failed for bot trade ${botTrade.id}`,
    );
  }

  /**
   * The bot's stock as it stood when the trade started.
   *
   * In-memory first, then the Redis mirror, because a completion arriving after
   * a bot-service restart has no in-memory state at all, and refusing there
   * strands a leg whose items may already have moved.
   */
  private async stockBaseline(
    tradeState: TradeState,
    botTradeId: BotTrade["id"],
  ): Promise<InventoryItem[]> {
    const inMemory = tradeState.gameData.botInventory ?? [];
    if (inMemory.length) return inMemory;

    try {
      const stored = await this.ctx.redis
        .getClient()
        .get(stockBaselineKey(botTradeId));
      if (!stored) return inMemory;
      return ItemsMapSchema.parse(JSON.parse(stored));
    } catch (error) {
      this.log("warn", "Could not read the mirrored stock baseline", {
        botTradeId,
        error: error instanceof Error ? error.message : String(error),
      });
      return inMemory;
    }
  }

  /**
   * A completion nobody could check, credited on the agent's word alone.
   *
   * A read that did not happen is not evidence in either direction, so it must
   * not be treated as one. Refusing here would make every trade depend on the
   * lobby bot being alive, and a refused completion is not free: the leg times
   * out and deallocates while the items have already physically moved.
   *
   * So the leg settles and this says loudly that it was not verified. What
   * stands behind it is the agent's own evidence: it re-reads the partner's
   * accepted notice on the very frame it commits on, and that notice only
   * appears once the partner's SECOND tap has landed.
   */
  private async alertUnverified(
    botId: Bot["id"],
    tradeState: TradeState,
    botTrade: BotTradeWithAllRelations,
    message: TradeCompletedMessage,
    reason: string,
  ): Promise<void> {
    this.log("warn", "Completion settled without an inventory check", {
      botId,
      parentTradeId: botTrade.trade.id,
      botTradeId: botTrade.id,
      robloxUsername: tradeState.robloxUsername,
      reason,
    });
    await this.ctx.notificationService.sendDiscordNotification(
      [
        `**Trade Settled Without Verification**`,
        `- **Bot ID:** ${botId}`,
        `- **Parent Trade ID:** ${botTrade.trade.id}`,
        `- **Bot Trade ID:** ${botTrade.id}`,
        `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
        `- **Reason:** ${reason}`,
        `- **Snapshot User Items:** ${this.formatTradeItems(message.tradeItems?.userItems ?? [])}`,
        `- **Snapshot Bot Items:** ${this.formatTradeItems(message.tradeItems?.botItems ?? [])}`,
      ].join("\n"),
      TRADE_INTEGRITY_WEBHOOK,
    );
  }

  private async alertSettlementFailure(
    botId: Bot["id"],
    tradeState: TradeState,
    botTrade: BotTradeWithAllRelations,
    message: TradeCompletedMessage,
    title: string,
    reason: string,
  ): Promise<void> {
    await this.ctx.notificationService.sendDiscordNotification(
      [
        `**CRITICAL: ${title}**`,
        `- **Bot ID:** ${botId}`,
        `- **Parent Trade ID:** ${botTrade.trade.id}`,
        `- **Bot Trade ID:** ${botTrade.id}`,
        `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
        `- **Reason:** ${reason}`,
        `- **Snapshot User Items:** ${this.formatTradeItems(message.tradeItems?.userItems ?? [])}`,
        `- **Snapshot Bot Items:** ${this.formatTradeItems(message.tradeItems?.botItems ?? [])}`,
        `- **Received Items:** ${this.formatTradeItems(message.receivedItems)}`,
      ].join("\n"),
      TRADE_INTEGRITY_WEBHOOK,
    );
  }

  /**
   * The bot's current stock, however this particular bot can be asked.
   *
   * Which read applies is decided by the DRIVER, never by trying one and
   * seeing. A screen-reading bot cannot answer get_inventory_quantities, and
   * executeBotRead treats that as a failure worth retrying: three attempts at
   * TRADE_ACTION_TIMEOUT_MS plus backoff is 16.5s of guaranteed-useless wait,
   * on its own past the 15s HANDLER_TIMEOUT_MS that abandons this handler
   * before it can settle the leg.
   */
  private async readCurrentStock(
    botId: Bot["id"],
    itemsToCheck: Array<Pick<TradeItem, "name" | "category">>,
    baseline: InventoryItem[],
    screenReader: boolean,
  ): Promise<Record<string, number>> {
    if (!screenReader) return this.readBotQuantities(botId, itemsToCheck);

    const owner = await this.ctx.botService.getLobbyOwnerFor(botId);
    if (!owner)
      throw new Error(`No lobby owner could read the stock of bot ${botId}`);

    const botName = await this.ctx.botService.getBotName(botId);
    const response = await this.ctx.gameSessionManager.getUserInventory(
      owner,
      botName,
      SETTLEMENT_READ_TIMEOUT_MS,
    );
    if (!response.success || !response.data?.items)
      throw new Error(
        `Lobby owner ${owner} could not read the stock of bot ${botId}: ${response.error ?? "no inventory data"}`,
      );

    // Parsed, not cast. A bot action's `data` is z.record(z.unknown()) and the
    // typed response is a hand-written assertion over it, so nothing has
    // checked this is even an array - Lua encodes an empty one as {}. The
    // baseline goes through this same schema, and the two sides of a diff have
    // to be the same shape to be comparable at all.
    const current = ItemsMapSchema.parse(response.data.items);

    const lost = unexplainedLosses(baseline, current, itemsToCheck);
    if (lost.length > 0)
      throw new Error(
        `Stock read for bot ${botId} is missing ${lost.length} item(s) this trade never touched, so it cannot witness settlement: ${lost.slice(0, 10).join(", ")}`,
      );

    return quantitiesFor(current, itemsToCheck);
  }

  /**
   * Current quantities from a bot that runs its own executor.
   *
   * Screen-reading bots never reach here: they cannot answer
   * get_inventory_quantities, and executeBotRead would treat that as a failure
   * worth retrying - three attempts at TRADE_ACTION_TIMEOUT_MS plus backoff is
   * 16.5s of guaranteed-useless wait, on its own past the 15s
   * HANDLER_TIMEOUT_MS that abandons this handler before it can settle. They
   * are routed to assertGiversLostItems by driver, never by trying and seeing.
   */
  private async readBotQuantities(
    botId: Bot["id"],
    itemsToCheck: Array<Pick<TradeItem, "name" | "category">>,
  ): Promise<Record<string, number>> {
    const direct = await this.ctx.gameSessionManager.getBotInventoryQuantities(
      botId,
      itemsToCheck,
    );
    if (!direct.success || !direct.data?.quantities)
      throw new Error(
        `Targeted inventory lookup returned no data for bot ${botId}: ${direct.error ?? "no quantities"}`,
      );
    return direct.data.quantities;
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
