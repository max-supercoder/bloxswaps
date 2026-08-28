import { actionableLegs, isDepositLeg } from "@bloxswaps/common";
import {
  type Bot,
  BotTradeStatus,
  Role,
  TradeCancelReason,
  TradeRole,
  TradeStatus,
} from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import {
  calculateTradeTimeout,
  STOCK_BASELINE_TTL_SECONDS,
  stockBaselineKey,
} from "../../../../constants/bot.constants";
import {
  FRAUD_ALERTS_WEBHOOK,
  INVENTORY_DIAGNOSTICS_WEBHOOK,
  TRADE_INTEGRITY_WEBHOOK,
} from "../../../../constants/webhook.constants";
import type { TradeWithAllRelations } from "../../../trade/trade.types";
import { TradeTimeoutService } from "../../../trade/trade-timeout.service";
import type { GameData, TradeItem, TradeStartedMessage } from "../../schemas";
import { performFraudCheck } from "../../utils/fraud-detection";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

type BotTradeFromTrade = TradeWithAllRelations["botTrades"][number];

type InventoryItem = NonNullable<GameData["botInventory"]>[number];
type InventoryDebug = NonNullable<GameData["botInventoryDebug"]>;
type InventoryDebugEntry = InventoryDebug["rawItems"][number];

type MissingItemDiagnostic = {
  expectedName: string;
  expectedType: string;
  expectedQuantity: number;
  snapshotAvailableQuantity: number;
  snapshotTotalQuantity: number;
  rawKeyMatches: InventoryDebugEntry[];
  droppedUnknownTypeMatches: InventoryDebugEntry[];
  sameNameDifferentType: Array<
    Pick<InventoryItem, "inGameName" | "type" | "quantity">
  >;
  similarRawNames: string[];
};

/**
 * Handles trade initiation events
 */
@Injectable()
export class TradeStartedHandler extends BaseEventHandler<TradeStartedMessage> {
  readonly eventName = "trade_started";
  private readonly inventoryLogPrefix = "[TRADE_STARTED]";

  constructor(
    ctx: HandlerContext,
    private readonly tradeTimeoutService: TradeTimeoutService,
  ) {
    super(ctx);
  }

  async handle(message: TradeStartedMessage): Promise<void> {
    const { botId, userId } = message;
    const { bot, userTrade, botTrade } =
      await this.resolveTradeContext(message);

    await this.assertNotHoldingForAdmin(bot, userTrade, message);

    // Deposit-first must be checked before the fraud check: on a gated withdraw
    // bot the fraud check would see incomplete items and produce false positives.
    await this.assertDepositFirst(bot, botTrade, userTrade, message);
    await this.assertNoFraud(bot, userTrade, botTrade, message);

    // Send botTradeId to Lua after fast guards pass so waitForBotTradeId()
    // resolves before the slower inventory checks below.
    void this.ctx.gameSessionManager.sendStateUpdate(botId, {
      currentBotTradeId: botTrade.id,
    });

    await this.assertEveryItemIsIdentifiable(bot, userTrade, botTrade);

    const expectedUserItems = this.toTradeItems(botTrade.items, TradeRole.USER);
    await this.assertUserInventory(
      botId,
      userTrade,
      expectedUserItems,
      message,
    );

    const botItemsToReceive = botTrade.items.filter(
      (item) => item.tradeRole === TradeRole.APP,
    );
    const liveBotInventory = await this.assertBotInventory(
      bot,
      userTrade,
      botTrade.id,
      botItemsToReceive,
      message,
    );

    // All guards passed — now set in-memory state and notify Lua
    const tradeState = this.initTradeState(
      botTrade,
      userTrade,
      message,
      liveBotInventory,
    );
    const userItemCount = expectedUserItems.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );
    const inventorySize = message.gameData?.userInventory?.length ?? 0;
    const timeoutSeconds = calculateTradeTimeout(userItemCount, inventorySize);
    this.tradeTimeoutService.startTradeTimeout(
      botTrade.id,
      tradeState.userId,
      botId,
      timeoutSeconds,
      this.ctx.gameSessionManager,
    );
    await this.addBotItemsToTrade(botId, botItemsToReceive, tradeState);
    this.log(
      "info",
      "Trade setup completed",
      this.buildLogContext({
        message,
        tradeState,
        extra: {
          parentTradeId: userTrade.id,
          botTradeId: botTrade.id,
          eventRobloxUserId: userId,
        },
      }),
    );
  }

  // The lua auto-accepts whoever asks first, so a waiting admin would lose the window to a faster user
  private async assertNotHoldingForAdmin(
    bot: Bot,
    userTrade: TradeWithAllRelations,
    message: TradeStartedMessage,
  ): Promise<void> {
    if (userTrade.user.roles.includes(Role.ADMIN)) return;

    // A decline carries no leg id, so trade_cancelled attributes it to whatever leg the bot's state
    // still points at. Firing one while another trade owns that state would cancel that leg instead
    // of this window — leave those to the stale-state clear in buildTradeState.
    if (this.ctx.gameSessionManager.getBotState(bot.id)?.currentTrade) return;

    // Indexed read first: it keeps the lobby round trip below off every window with no admin waiting
    const adminLegs = await this.ctx.prisma.botTrade.findMany({
      where: {
        botId: bot.id,
        status: BotTradeStatus.IN_PROGRESS,
        trade: {
          status: TradeStatus.IN_PROGRESS,
          user: { roles: { has: Role.ADMIN } },
        },
      },
      select: {
        trade: {
          select: {
            user: {
              select: { robloxUserId: true, robloxUsername: true },
            },
            botTrades: {
              select: {
                botId: true,
                status: true,
                items: { select: { tradeRole: true } },
              },
            },
          },
        },
      },
    });

    // Same predicate the outgoing gate serves on: a withdrawal still waiting on its deposit can't
    // execute here yet, so it must not hold the bot against a user who can trade now.
    const waitingAdmins = adminLegs
      .map((leg) => leg.trade)
      .filter((trade) =>
        actionableLegs(trade.botTrades).some((leg) => leg.botId === bot.id),
      )
      .map((trade) => trade.user);
    if (waitingAdmins.length === 0) return;

    // An admin holds a leg here, so presence decides the gate
    // A roster we cannot read leaves the gate off — declining paying users on a failed read is worse
    const lobby = await this.ctx.gameSessionManager
      .getAllLobbyPlayers(bot.id)
      .catch((error) => {
        this.log(
          "warn",
          "Lobby read failed while checking for a waiting admin",
          {
            botId: bot.id,
            error: error instanceof Error ? error.message : String(error),
          },
        );
        return [];
      });
    const present = new Set(lobby.map((player) => String(player.userId)));
    const holder = waitingAdmins.find((admin) =>
      present.has(admin.robloxUserId),
    );
    if (!holder) return;

    this.log("info", "Holding the bot for an admin waiting in its lobby", {
      botId: bot.id,
      declinedUser: message.username,
      waitingAdmin: holder.robloxUsername,
    });
    await this.rejectTrade(bot.id, { targetUserId: message.userId });
    throw new Error(`Bot ${bot.id} is held for admin ${holder.robloxUsername}`);
  }

  private async resolveTradeContext(message: TradeStartedMessage): Promise<{
    bot: Bot;
    userTrade: TradeWithAllRelations;
    botTrade: BotTradeFromTrade;
  }> {
    const { botId, username } = message;
    const bot = await this.ctx.prisma.bot.findUnique({ where: { id: botId } });
    if (!bot) throw new Error(`Bot ${botId} not found`);

    // message.userId is the roblox id the event itself carries — resolve on that, not the name.
    const userTrade = await this.ctx.tradeService.getUserTradeByRobloxUserId(
      message.userId,
    );
    if (!userTrade) {
      this.log(
        "warn",
        "No active user trade found for trade start",
        this.buildLogContext({
          message,
          extra: {
            botName: bot.name,
            eventRobloxUserId: message.userId,
            lookupUsername: username,
          },
        }),
      );
      await this.rejectTrade(botId, { targetUserId: message.userId });
      throw new Error(`No active trade found for user ${username}`);
    }

    const botTrade = userTrade.botTrades.find(
      (bt) => bt.botId === botId && bt.status === BotTradeStatus.IN_PROGRESS,
    );
    if (!botTrade) {
      this.log(
        "error",
        "No in-progress bot trade found for active user trade",
        this.buildLogContext({
          message,
          extra: {
            botName: bot.name,
            eventRobloxUserId: message.userId,
            parentTradeId: userTrade.id,
            totalBotTrades: userTrade.botTrades.length,
          },
        }),
      );
      throw new Error(`No active bot trade found for bot ${botId}`);
    }

    this.log(
      "info",
      "Resolved active trade",
      this.buildLogContext({
        message,
        extra: {
          parentTradeId: userTrade.id,
          botTradeId: botTrade.id,
          executionOrder: botTrade.executionOrder,
          totalBotTrades: userTrade.botTrades.length,
        },
      }),
    );

    return { bot, userTrade, botTrade };
  }

  private async assertNoFraud(
    bot: Bot,
    userTrade: TradeWithAllRelations,
    botTrade: BotTradeFromTrade,
    message: TradeStartedMessage,
  ): Promise<void> {
    const { botId, userId, username } = message;
    const { isFraud, reason, newBalance } = await performFraudCheck(
      botTrade.items,
      userTrade.user.siteBalance,
    );
    if (!isFraud) return;

    this.log(
      "info",
      "Fraud detected",
      this.buildLogContext({
        message,
        extra: {
          parentTradeId: userTrade.id,
          botTradeId: botTrade.id,
          botName: bot.name,
          eventRobloxUserId: userId,
          eventUsername: username,
          reason: reason ?? "unknown",
          newBalance: String(newBalance),
        },
      }),
    );
    void this.ctx.notificationService.sendDiscordNotification(
      `**Fraud Detected (Trade Started)**\n` +
        `botId: ${botId}\n` +
        `botName: ${bot.name}\n` +
        `tradeId: ${userTrade.id}\n` +
        `userId: ${userId}\n` +
        `username: ${username}\n` +
        `reason: ${reason}`,
      FRAUD_ALERTS_WEBHOOK,
    );
    await this.rejectTrade(botId, {
      cancelTradeId: userTrade.id,
      cancelReason: TradeCancelReason.FRAUD_DETECTED,
      targetUserId: message.userId,
    });
    throw new Error(`Fraud detected for bot ${botId}: ${reason}`);
  }

  private async assertDepositFirst(
    bot: Bot,
    botTrade: BotTradeFromTrade,
    userTrade: TradeWithAllRelations,
    message: TradeStartedMessage,
  ): Promise<void> {
    const { botId } = message;
    const actionable = actionableLegs(userTrade.botTrades);
    if (actionable.some((leg) => leg.botId === botId)) return;

    // Not actionable here means the blocker is the IN_PROGRESS deposit leg on another bot.
    const depositLeg = actionable[0];
    const depositBot = await this.ctx.prisma.bot.findUnique({
      where: { id: depositLeg.botId },
    });
    this.log(
      "warn",
      "Withdraw attempted before deposit leg completed",
      this.buildLogContext({
        message,
        extra: {
          parentTradeId: userTrade.id,
          botTradeId: botTrade.id,
          currentBotName: bot.name,
          depositBotId: depositLeg.botId,
          depositBotName: depositBot?.name,
        },
      }),
    );
    // Fire-and-forget, no DB mutation in this path (rejectTrade fire-and-forgets the Lua decline internally).
    void this.rejectTrade(botId, { targetUserId: message.userId }).catch(
      (e: unknown) =>
        this.logger.warn("Fire-and-forget deposit-first rejection failed", e),
    );
    throw new Error(`Deposit leg not completed yet for bot ${botId}`);
  }

  private initTradeState(
    botTrade: BotTradeFromTrade,
    userTrade: TradeWithAllRelations,
    message: TradeStartedMessage,
    liveBotInventory?: InventoryItem[],
  ): TradeState {
    const { botId, username, gameData } = message;
    const currentTradeState =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;
    if (currentTradeState) {
      this.log(
        "info",
        "Clearing stale trade state for bot",
        this.buildLogContext({
          message,
          tradeState: currentTradeState,
          extra: {
            staleBotTradeId: currentTradeState.tradeId,
          },
        }),
      );
      // Silent clear — setBotTrade below sends the correct notification.
      this.ctx.gameSessionManager.updateBotState(botId, { currentTrade: null });
    }

    const mergedGameData = liveBotInventory
      ? { ...gameData, botInventory: liveBotInventory }
      : gameData;

    const tradeState: TradeState = {
      tradeId: botTrade.id,
      userId: userTrade.user.id,
      robloxUserId: userTrade.user.robloxUserId,
      robloxUsername: username,
      cancellationReason: undefined,
      botItemsAdded: false,
      userItems: [],
      botItems: [],
      expectedItems: this.toTradeItems(botTrade.items, TradeRole.USER),
      expectedBotItems: this.toTradeItems(botTrade.items, TradeRole.APP),
      gameData: mergedGameData,
    };

    this.ctx.gameSessionManager.setBotTrade(botId, tradeState);
    // Fire-and-forget: this is a spare copy of the baseline, so failing to
    // write it must never fail a trade that is otherwise fine to start.
    void this.persistStockBaseline(botTrade.id, mergedGameData?.botInventory);
    return tradeState;
  }

  /**
   * Mirror the stock baseline outside process memory.
   *
   * Completion proves settlement by diffing the bot's stock against this. Held
   * only in the in-memory trade state it is lost to a bot-service restart, and
   * completion then cannot tell a settled trade from one the partner declined
   * at ARE YOU SURE - so it refuses, and a leg whose items have already moved
   * is left for PLAYER_LEFT to cancel, uncredited.
   */
  private async persistStockBaseline(
    botTradeId: BotTradeFromTrade["id"],
    botInventory: InventoryItem[] | undefined,
  ): Promise<void> {
    if (!botInventory?.length) return;
    try {
      await this.ctx.redis
        .getClient()
        .set(stockBaselineKey(botTradeId), JSON.stringify(botInventory), {
          EX: STOCK_BASELINE_TTL_SECONDS,
        });
    } catch (error) {
      this.log("warn", "Could not mirror the stock baseline", {
        botTradeId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * What the user owns, from whoever can actually see it.
   *
   * An executor bot reads its partner's inventory itself and ships it on
   * trade_started. A screen-reading bot cannot — nothing on screen shows another
   * player's inventory — so its lobby owner is asked instead, which is the same
   * GetFullInventory call made by a client that is in the same server.
   */
  private async resolveUserInventory(
    botId: Bot["id"],
    message: TradeStartedMessage,
  ): Promise<NonNullable<GameData["userInventory"]> | null> {
    if (message.gameData?.userInventory) return message.gameData.userInventory;

    const lobbyOwnerId = await this.ctx.botService.getLobbyOwnerFor(botId);
    if (!lobbyOwnerId) return null;

    try {
      const response = await this.ctx.gameSessionManager.getUserInventory(
        lobbyOwnerId,
        message.username,
      );
      if (!response.success || !response.data?.items) return null;
      return response.data.items;
    } catch (error) {
      this.log("info", "Lobby owner could not read the user inventory", {
        botId,
        lobbyOwnerId,
        robloxUsername: message.username,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * Refuse a leg naming an item this bot could never identify.
   *
   * Only for screen readers: an executor bot addresses items by name and has no
   * opinion about what they look like. For a screen reader the refusal is not a
   * judgement call - see LookalikesService.unidentifiable - and taking the leg
   * anyway means opening a window, walking the whole inventory, and dying
   * BOT_MISSING_ITEMS with the trade's clock spent.
   *
   * The leg is CANCELLED, not re-routed. This used to say the API would "route
   * it to a bot that can do it"; nothing does. `rejectLeg` cancels the leg, or
   * the whole trade when a deposit cascade applies, and no reallocation step
   * exists anywhere. Re-routing would also have nothing to route to while
   * `bots:tradable` holds a single screen-reading bot, which is the current
   * fleet: the only other enabled bot is the lobby owner, and a lobby owner
   * never trades. Worth building when a second tradable bot exists, and not
   * before - it would be untested machinery on the allocation path.
   */
  private async assertEveryItemIsIdentifiable(
    bot: Bot,
    userTrade: TradeWithAllRelations,
    botTrade: BotTradeFromTrade,
  ): Promise<void> {
    const lookalikes = this.ctx.lookalikes;
    if (!lookalikes) return;
    if (!(await this.ctx.botService.isScreenReader(bot.id))) return;

    const blind = await lookalikes.unidentifiable(botTrade.items);
    if (blind.length === 0) return;

    this.log("warn", "This bot cannot identify an item on this leg", {
      botId: bot.id,
      botTradeId: botTrade.id,
      items: this.formatTradeItems(this.toTradeItems(blind)),
    });
    await this.rejectLeg(
      bot.id,
      userTrade,
      botTrade,
      TradeCancelReason.BOT_CANNOT_IDENTIFY,
      userTrade.user.robloxUserId,
    );
    throw new Error(
      `Bot ${bot.id} cannot identify ${blind
        .map(
          (item: BotTradeFromTrade["items"][number]) =>
            item.itemDetails.inGameName,
        )
        .join(", ")} on any frame`,
    );
  }

  private async assertUserInventory(
    botId: string,
    userTrade: TradeWithAllRelations,
    expectedUserItems: TradeItem[],
    message: TradeStartedMessage,
  ): Promise<void> {
    // Nothing to check, so nothing to ask. Half the legs in a matrix run are
    // pure withdrawals, and each was paying a measured ~360ms lobby-owner round
    // trip to filter an empty list.
    if (expectedUserItems.length === 0) return;

    const userInventory = await this.resolveUserInventory(botId, message);
    if (userInventory === null) {
      // Nobody could read it. The offer itself is checked against the leg at
      // trade_accept_requested, so the trade is still gated — just later, on
      // what the user actually put in the window rather than what they own.
      this.log(
        "info",
        "Skipping the user inventory pre-check, nobody could read it",
        {
          botId,
          robloxUsername: message.username,
        },
      );
      return;
    }

    const userMissingItems = expectedUserItems.filter((expectedItem) => {
      const userQuantity = this.getInventoryQuantity(
        userInventory,
        expectedItem.name,
        expectedItem.category,
      );
      return userQuantity < expectedItem.quantity;
    });

    if (userMissingItems.length === 0) return;
    await this.handleMissingItems(botId, userTrade, userMissingItems);
    throw new Error(
      `User missing ${userMissingItems.length} required item(s) for trade on bot ${botId}`,
    );
  }

  private async assertBotInventory(
    bot: Bot,
    userTrade: TradeWithAllRelations,
    botTradeId: number,
    botItemsToReceive: BotTradeFromTrade["items"],
    message: TradeStartedMessage,
  ): Promise<InventoryItem[] | undefined> {
    const { botId, username } = message;
    let botInventory = message.gameData?.botInventory;

    if (!botInventory || botInventory.length === 0) {
      this.log(
        "info",
        "Missing bot inventory snapshot in trade_started payload",
        {
          botId,
          parentTradeId: userTrade.id,
          eventUsername: username,
          botTradeId,
        },
      );
      botInventory = await this.requestLiveBotInventory(
        bot,
        userTrade.id,
        username,
      );
    }

    if (!botInventory || botInventory.length === 0) {
      await this.alertBaselineFetchFailure(bot, userTrade, botTradeId);
      await this.handleBotInventoryUnavailable(bot, userTrade);
      throw new Error(
        `Bot inventory unavailable for trade validation on bot ${botId}`,
      );
    }

    const botMissingItems = botItemsToReceive.filter((item) => {
      const botQuantity = this.getInventoryQuantity(
        botInventory,
        item.itemDetails.inGameName,
        item.itemDetails.type,
      );
      return botQuantity < item.quantity;
    });

    if (botMissingItems.length === 0)
      return message.gameData?.botInventory?.length ? undefined : botInventory;

    const botInventoryDebug = message.gameData?.botInventoryDebug;
    const missingItemDiagnostics = this.buildMissingItemDiagnostics(
      botMissingItems,
      botInventory,
      botInventoryDebug,
    );

    this.log(
      "info",
      "Bot inventory mismatch before cancellation",
      this.buildLogContext({
        message,
        extra: {
          parentTradeId: userTrade.id,
          botTradeId,
          botName: bot.name,
          eventUsername: username,
          botInventoryCount: botInventory.length,
        },
      }),
    );
    this.sendInventoryDiagnosticsText(
      "Bot inventory mismatch before cancellation",
      this.buildMismatchDiscordLines({
        botId,
        botName: bot.name,
        tradeId: userTrade.id,
        username,
        botInventoryCount: botInventory.length,
        diagnostics: missingItemDiagnostics,
        botInventoryDebug,
      }),
    );

    await this.handleBotMissingItems(
      bot,
      userTrade,
      botMissingItems,
      botInventory,
    );
    throw new Error(
      `Bot ${botId} missing ${botMissingItems.length} required item(s) for trade`,
    );
  }

  private async addBotItemsToTrade(
    botId: string,
    botItemsToReceive: BotTradeFromTrade["items"],
    tradeState: TradeState,
  ): Promise<void> {
    if (botItemsToReceive.length === 0 || tradeState.botItemsAdded) return;

    // With the lookalikes, or the bot cannot tell its OWN items apart either.
    // Measured live: a leg for three items that all print "Stickers" logged
    // `search_ambiguous_no_artwork` on every one and fell back to a grid walk
    // that then ate the trade's whole timeout.
    const botItems = await this.withLookalikes(
      this.toTradeItems(botItemsToReceive),
    );

    await Promise.all([
      this.ctx.gameSessionManager.addItemsToTrade(botId, botItems),
      this.ctx.gameSessionManager.setBotTrade(botId, {
        ...tradeState,
        botItemsAdded: true,
      }),
    ]);
  }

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

  private getInventoryQuantityByName(
    inventory: InventoryItem[],
    expectedName: string,
  ): number {
    const normalizedName = this.normalizeInventoryField(expectedName);

    return inventory
      .filter(
        (item) =>
          this.normalizeInventoryField(item.inGameName) === normalizedName,
      )
      .reduce((total, item) => total + item.quantity, 0);
  }

  private sendInventoryDiagnosticsLog(
    title: string,
    details: Record<string, unknown>,
  ): void {
    const payload = JSON.stringify(details, null, 2);
    const maxPayloadLength = 3000;
    const truncatedPayload =
      payload.length > maxPayloadLength
        ? `${payload.slice(0, maxPayloadLength)}\n...`
        : payload;

    void this.ctx.notificationService.sendDiscordNotification(
      `**${this.inventoryLogPrefix} ${title}**\n\`\`\`json\n${truncatedPayload}\n\`\`\``,
      INVENTORY_DIAGNOSTICS_WEBHOOK,
    );
  }

  private sendInventoryDiagnosticsText(title: string, lines: string[]): void {
    const payload = lines.join("\n");
    const maxPayloadLength = 3200;
    const truncatedPayload =
      payload.length > maxPayloadLength
        ? `${payload.slice(0, maxPayloadLength)}\n...`
        : payload;

    void this.ctx.notificationService.sendDiscordNotification(
      `**${this.inventoryLogPrefix} ${title}**\n${truncatedPayload}`,
      INVENTORY_DIAGNOSTICS_WEBHOOK,
    );
  }

  private normalizeForSimilarity(value: string): string {
    return this.normalizeInventoryField(value).replace(/[^a-z0-9]/g, "");
  }

  private findSimilarRawNames(
    expectedName: string,
    rawItems: InventoryDebugEntry[],
  ): string[] {
    const expected = this.normalizeForSimilarity(expectedName);
    if (!expected) return [];

    const uniqueNames = Array.from(
      new Set(rawItems.map((entry) => entry.name)),
    );
    const similarNames = uniqueNames.filter((name) => {
      const normalized = this.normalizeForSimilarity(name);
      if (!normalized || normalized === expected) return false;
      return normalized.includes(expected) || expected.includes(normalized);
    });

    return similarNames.slice(0, 3);
  }

  private buildMissingItemDiagnostics(
    botMissingItems: BotTradeFromTrade["items"],
    botInventory: InventoryItem[],
    botInventoryDebug?: GameData["botInventoryDebug"],
  ): MissingItemDiagnostic[] {
    const rawItems = botInventoryDebug?.rawItems ?? [];
    const droppedUnknownType = botInventoryDebug?.droppedUnknownType ?? [];

    return botMissingItems.map((item) => {
      const expectedName = item.itemDetails.inGameName;
      const expectedType = item.itemDetails.type;
      const normalizedExpectedName = this.normalizeInventoryField(expectedName);
      const snapshotAvailableQuantity = this.getInventoryQuantity(
        botInventory,
        expectedName,
        expectedType,
      );

      const rawKeyMatches = rawItems.filter(
        (entry) =>
          this.normalizeInventoryField(entry.name) === normalizedExpectedName,
      );
      const droppedUnknownTypeMatches = droppedUnknownType.filter(
        (entry) =>
          this.normalizeInventoryField(entry.name) === normalizedExpectedName,
      );
      const sameNameDifferentType = botInventory
        .filter(
          (inv) =>
            this.normalizeInventoryField(inv.inGameName) ===
              normalizedExpectedName &&
            this.normalizeInventoryField(inv.type) !==
              this.normalizeInventoryField(expectedType),
        )
        .map((inv) => ({
          inGameName: inv.inGameName,
          type: inv.type,
          quantity: inv.quantity,
        }));
      const rawTotalQuantity = rawKeyMatches.reduce(
        (total, entry) => total + entry.quantity,
        0,
      );
      const snapshotTotalQuantity =
        rawItems.length > 0
          ? rawTotalQuantity
          : this.getInventoryQuantityByName(botInventory, expectedName);

      return {
        expectedName,
        expectedType,
        expectedQuantity: item.quantity,
        snapshotAvailableQuantity,
        snapshotTotalQuantity,
        rawKeyMatches,
        droppedUnknownTypeMatches,
        sameNameDifferentType,
        similarRawNames: this.findSimilarRawNames(expectedName, rawItems),
      };
    });
  }

  private formatDebugEntryList(
    entries: InventoryDebugEntry[],
    limit = 3,
  ): string {
    if (entries.length === 0) return "none";

    const shownEntries = entries
      .slice(0, limit)
      .map((entry) => `${entry.section}:${entry.name}x${entry.quantity}`);
    const hiddenCount = entries.length - shownEntries.length;
    if (hiddenCount > 0) shownEntries.push(`+${hiddenCount} more`);

    return shownEntries.join(", ");
  }

  private formatTypeMismatchList(
    entries: MissingItemDiagnostic["sameNameDifferentType"],
    limit = 3,
  ): string {
    if (entries.length === 0) return "none";

    const shownEntries = entries
      .slice(0, limit)
      .map((entry) => `${entry.type}x${entry.quantity}`);
    const hiddenCount = entries.length - shownEntries.length;
    if (hiddenCount > 0) shownEntries.push(`+${hiddenCount} more`);

    return shownEntries.join(", ");
  }

  private buildMismatchDiscordLines(params: {
    botId: string;
    botName: string;
    tradeId: string;
    username: string;
    botInventoryCount: number;
    diagnostics: MissingItemDiagnostic[];
    botInventoryDebug?: GameData["botInventoryDebug"];
  }): string[] {
    const {
      botId,
      botName,
      tradeId,
      username,
      botInventoryCount,
      diagnostics,
      botInventoryDebug,
    } = params;

    const lines = [
      `botId: ${botId}`,
      `botName: ${botName}`,
      `tradeId: ${tradeId}`,
      `username: ${username}`,
      `snapshotItems: ${botInventoryCount}`,
      `rawInventoryKeys: ${botInventoryDebug?.rawItems.length ?? 0}`,
      `droppedUnknownType: ${botInventoryDebug?.droppedUnknownType.length ?? 0}`,
      `missingItems: ${diagnostics.length}`,
      "",
      "missing diagnostics:",
    ];

    const maxItems = 5;
    diagnostics.slice(0, maxItems).forEach((diagnostic) => {
      lines.push(
        `- ${diagnostic.expectedName} (${diagnostic.expectedType}) need ${diagnostic.expectedQuantity}, snapshot available ${diagnostic.snapshotAvailableQuantity}`,
      );
      lines.push(
        `  rawKeys: ${this.formatDebugEntryList(diagnostic.rawKeyMatches, 2)}`,
      );
      lines.push(
        `  droppedUnknownType: ${this.formatDebugEntryList(diagnostic.droppedUnknownTypeMatches, 2)}`,
      );
      lines.push(
        `  sameNameDifferentType: ${this.formatTypeMismatchList(diagnostic.sameNameDifferentType, 2)}`,
      );
      lines.push(
        `  similarRawNames: ${
          diagnostic.similarRawNames.length > 0
            ? diagnostic.similarRawNames.join(", ")
            : "none"
        }`,
      );
    });

    if (diagnostics.length > maxItems) {
      lines.push(
        `...and ${diagnostics.length - maxItems} more missing item(s)`,
      );
    }

    return lines;
  }

  private async requestLiveBotInventory(
    bot: Bot,
    tradeId: string,
    username: string,
  ): Promise<InventoryItem[] | undefined> {
    try {
      // Ask the bot for its own stock only if it CAN answer. A screen-reading bot
      // — nothing on screen gives an item's type, which is what the API resolves
      // on — and asking anyway cost a measured ~400ms on every one of 12 trades,
      // on the critical path, before falling back. Its lobby owner reads the
      // stock as an ordinary player in the same server. An executor bot is
      // still asked first, and still falls back if its executor is wedged.
      const screenReader = await this.ctx.botService.isScreenReader(bot.id);
      let inventoryResponse = screenReader
        ? {
            success: false as const,
            data: undefined,
            error: "screen-reading bot cannot read its own stock",
          }
        : await this.ctx.gameSessionManager.getUserInventory(bot.id, bot.name);

      if (!inventoryResponse.success || !inventoryResponse.data?.items) {
        const owner = await this.ctx.botService.getLobbyOwnerFor(bot.id);
        if (owner)
          inventoryResponse =
            await this.ctx.gameSessionManager.getUserInventory(owner, bot.name);
      }

      if (!inventoryResponse.success || !inventoryResponse.data?.items) {
        this.log(
          "info",
          "Live bot inventory request failed during trade start",
          {
            botId: bot.id,
            botName: bot.name,
            tradeId,
            username,
            success: String(inventoryResponse.success),
            error: inventoryResponse.error ?? "missing inventory data",
          },
        );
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
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.log(
        "error",
        "Error requesting live bot inventory during trade start",
        {
          botId: bot.id,
          botName: bot.name,
          tradeId,
          username,
          error: errorMessage,
        },
      );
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

  private async handleMissingItems(
    botId: string,
    userTrade: TradeWithAllRelations,
    missingItems: TradeItem[],
  ): Promise<void> {
    const missingItemsText = missingItems
      .map(
        (item) =>
          `${item.quantity}x${this.ctx.itemDetailsCache.getDisplayName(item.name)}`,
      )
      .join(", ");

    this.log("info", "User missing required items at trade start", {
      botId,
      parentTradeId: userTrade.id,
      databaseUserId: userTrade.user.id,
      robloxUserId: userTrade.user.robloxUserId,
      robloxUsername: userTrade.user.robloxUsername,
      missingItemsCount: missingItems.length,
      missingItems: this.formatTradeItems(missingItems),
      missingItemsText,
    });

    // Fire-and-forget inventory refresh
    void this.fetchAndUpdateUserInventory(
      botId,
      userTrade.user.id,
      userTrade.user.robloxUsername,
    ).catch((e: unknown) =>
      this.logger.warn("Failed to refresh user inventory", e),
    );
    await this.rejectLeg(
      botId,
      userTrade,
      userTrade.botTrades.find(isDepositLeg),
      TradeCancelReason.USER_MISSING_ITEMS,
      userTrade.user.robloxUserId,
    );
  }

  private async handleBotMissingItems(
    bot: Bot,
    userTrade: TradeWithAllRelations,
    missingItems: BotTradeFromTrade["items"],
    botInventorySnapshot?: InventoryItem[],
  ): Promise<void> {
    const missingItemsText = missingItems
      .map(
        (item) =>
          `${item.quantity}x ${this.ctx.itemDetailsCache.getDisplayName(item.itemDetails.inGameName)}`,
      )
      .join(", ");

    this.log("info", "Bot missing required items for trade", {
      botId: bot.id,
      botName: bot.name,
      parentTradeId: userTrade.id,
      databaseUserId: userTrade.user.id,
      robloxUserId: userTrade.user.robloxUserId,
      robloxUsername: userTrade.user.robloxUsername,
      missingItemsCount: missingItems.length,
      missingItems: this.formatTradeItems(this.toTradeItems(missingItems)),
      missingItemsText,
    });

    // The bot can't fulfill this leg — cancel just it (a deposit whose credit funds the withdrawals cascades).
    await this.rejectLeg(
      bot.id,
      userTrade,
      userTrade.botTrades.find(
        (bt) => bt.botId === bot.id && bt.status === BotTradeStatus.IN_PROGRESS,
      ),
      TradeCancelReason.BOT_MISSING_ITEMS,
      userTrade.user.robloxUserId,
    );

    if (botInventorySnapshot?.length) {
      try {
        await this.ctx.inventoryService.syncBotInventory({
          id: bot.id,
          name: bot.name,
          items: botInventorySnapshot,
          game: "MM2",
        });
      } catch (error) {
        this.log("error", "Failed to sync bot inventory from trade snapshot", {
          botId: bot.id,
          parentTradeId: userTrade.id,
          error: error instanceof Error ? error.message : String(error),
        });
        this.updateBotInventory(bot).catch((fallbackError: unknown) => {
          this.log(
            "error",
            "Failed to refresh bot inventory after snapshot sync failure",
            {
              botId: bot.id,
              parentTradeId: userTrade.id,
              error:
                fallbackError instanceof Error
                  ? fallbackError.message
                  : String(fallbackError),
            },
          );
        });
      }
      return;
    }

    this.updateBotInventory(bot).catch((error: unknown) => {
      this.log("error", "Failed to get bot inventory for trade", {
        botId: bot.id,
        parentTradeId: userTrade.id,
        error: error instanceof Error ? error.message : String(error),
      });
    });
  }

  private async alertBaselineFetchFailure(
    bot: Bot,
    userTrade: TradeWithAllRelations,
    botTradeId: number,
  ): Promise<void> {
    await this.ctx.notificationService.sendDiscordNotification(
      [
        `**CRITICAL: Trade Started Baseline Fetch Failed**`,
        `- **Bot ID:** ${bot.id}`,
        `- **Bot Name:** ${bot.name}`,
        `- **Parent Trade ID:** ${userTrade.id}`,
        `- **Bot Trade ID:** ${botTradeId}`,
        `- **User:** ${userTrade.user.robloxUsername} (${userTrade.user.robloxUserId})`,
        `- **Reason:** Could not capture initial bot inventory snapshot — completion verification would have no baseline.`,
      ].join("\n"),
      TRADE_INTEGRITY_WEBHOOK,
    );
  }

  private async handleBotInventoryUnavailable(
    bot: Bot,
    userTrade: TradeWithAllRelations,
  ): Promise<void> {
    this.log("info", "Bot inventory unavailable for trade start validation", {
      botId: bot.id,
      botName: bot.name,
      parentTradeId: userTrade.id,
      databaseUserId: userTrade.user.id,
      robloxUserId: userTrade.user.robloxUserId,
      robloxUsername: userTrade.user.robloxUsername,
    });
    this.sendInventoryDiagnosticsLog(
      "Bot inventory unavailable for trade start validation",
      {
        botId: bot.id,
        botName: bot.name,
        tradeId: userTrade.id,
        robloxUsername: userTrade.user.robloxUsername,
      },
    );

    // Can't verify this bot for the leg — cancel just it (a deposit whose credit funds the withdrawals cascades).
    await this.rejectLeg(
      bot.id,
      userTrade,
      userTrade.botTrades.find(
        (bt) => bt.botId === bot.id && bt.status === BotTradeStatus.IN_PROGRESS,
      ),
      TradeCancelReason.BOT_INVENTORY_UNAVAILABLE,
      userTrade.user.robloxUserId,
    );
  }
}
