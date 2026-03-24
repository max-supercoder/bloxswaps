import {
  type Bot,
  BotTradeStatus,
  type Prisma,
  TradeCancelReason,
  TradeRole,
} from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { calculateTradeTimeout } from "../../../../constants/bot.constants";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants";
import {
  FRAUD_ALERTS_WEBHOOK,
  INVENTORY_DIAGNOSTICS_WEBHOOK,
} from "../../../../constants/webhook.constants";
import type { TradeWithAllRelations } from "../../../trade/trade.types";
import { TradeTimeoutService } from "../../../trade/trade-timeout.service";
import type { GameData, TradeItem, TradeStartedMessage } from "../../schemas";
import { performFraudCheck } from "../../utils/fraud-detection";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

type TradeItemWithDetails = Prisma.TradeItemGetPayload<{
  include: {
    itemDetails: true;
  };
}>;

type BotTradeFromTrade = TradeWithAllRelations["botTrades"][number];

type InventoryItem = NonNullable<GameData["botInventory"]>[number];
type InventoryDebug = NonNullable<GameData["botInventoryDebug"]>;
type InventoryDebugEntry = InventoryDebug["rawItems"][number];

type MissingItemDiagnostic = {
  expectedName: string;
  expectedType: string;
  expectedQuantity: number;
  availableQuantity: number;
  totalQuantity: number;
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

    // Execution order must be checked first — if the user is on the wrong bot,
    // the fraud check would see incomplete items and produce false positives.
    await this.assertExecutionOrder(bot, botTrade, userTrade, message);
    await this.assertNoFraud(bot, userTrade, botTrade, message);

    // Send botTradeId to Lua after fast guards pass so waitForBotTradeId()
    // resolves before the slower inventory checks below.
    void this.ctx.gameSessionManager.sendStateUpdate(botId, {
      currentBotTradeId: botTrade.id,
    });

    const expectedUserItems = botTrade.items
      .filter((item) => item.tradeRole === TradeRole.USER)
      .map((item) => ({
        name: item.itemDetails.inGameName,
        quantity: item.quantity,
        category: item.itemDetails.type,
      }));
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
    await this.addBotItemsAndNotify(
      bot,
      botId,
      botItemsToReceive,
      tradeState,
      message,
    );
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

  private async resolveTradeContext(message: TradeStartedMessage): Promise<{
    bot: Bot;
    userTrade: TradeWithAllRelations;
    botTrade: BotTradeFromTrade;
  }> {
    const { botId, username } = message;
    const bot = await this.ctx.botService.database.getBotById(botId);
    if (!bot) throw new Error(`Bot ${botId} not found`);

    const userTrade = await this.ctx.tradeService.getUserTrade(username);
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

  private async assertExecutionOrder(
    bot: Bot,
    botTrade: BotTradeFromTrade,
    userTrade: TradeWithAllRelations,
    message: TradeStartedMessage,
  ): Promise<void> {
    const { botId, userId, username } = message;
    const nextPending = userTrade.botTrades
      .sort((a, b) => a.executionOrder - b.executionOrder)
      .find((bt) => bt.status === BotTradeStatus.IN_PROGRESS);

    if (!nextPending || nextPending.botId === botId) return;

    const nextBot = await this.ctx.botService.database.getBotById(
      nextPending.botId,
    );
    this.log(
      "warn",
      "Execution order mismatch",
      this.buildLogContext({
        message,
        extra: {
          parentTradeId: userTrade.id,
          botTradeId: botTrade.id,
          currentBotName: bot.name,
          expectedNextBotId: nextPending.botId,
          expectedNextBotName: nextBot?.name,
          expectedExecutionOrder: nextPending.executionOrder,
        },
      }),
    );
    // Fire-and-forget all Lua/API calls — no DB mutation in this path
    void Promise.all([
      this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.CHAT_MESSAGE,
        username,
        `You should be trading with ${nextBot?.name} next, not ${bot.name}. Please trade with the next bot in the sequence.`,
      ),
      this.ctx.socialService
        .sendFriendRequest(nextPending.botId, userId)
        .then(() =>
          this.ctx.gameSessionManager
            .sendUserMessage(
              botId,
              MESSAGE_TYPES.CHAT_MESSAGE,
              username,
              `${nextBot?.name} tried sending you a connection request`,
            )
            .catch((e: unknown) =>
              this.logger.error("Failed to send connection request message", e),
            ),
        )
        .catch((e: unknown) =>
          this.logger.error("Failed to send friend request", e),
        ),
      this.rejectTrade(botId, { targetUserId: message.userId }),
    ]).catch((e: unknown) =>
      this.logger.warn("Fire-and-forget execution order rejection failed", e),
    );
    throw new Error(`Execution order mismatch for bot ${botId}`);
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
      // Using clearBotTrade here would briefly broadcast shouldAcceptRequests: true.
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
      gameData: mergedGameData,
    };

    this.ctx.gameSessionManager.setBotTrade(botId, tradeState);
    return tradeState;
  }

  private async assertUserInventory(
    botId: string,
    userTrade: TradeWithAllRelations,
    expectedUserItems: TradeItem[],
    message: TradeStartedMessage,
  ): Promise<void> {
    const userInventory = message.gameData?.userInventory || [];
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
    botItemsToReceive: TradeItemWithDetails[],
    message: TradeStartedMessage,
  ): Promise<InventoryItem[] | undefined> {
    const { botId, username } = message;
    if (botItemsToReceive.length === 0) return;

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
      return message.gameData?.botInventory ? undefined : botInventory;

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

  private async addBotItemsAndNotify(
    bot: Bot,
    botId: string,
    botItemsToReceive: TradeItemWithDetails[],
    tradeState: TradeState,
    message: TradeStartedMessage,
  ): Promise<void> {
    const { username } = message;

    if (botItemsToReceive.length > 0) {
      const botItems = botItemsToReceive.map((item) => ({
        name: item.itemDetails.inGameName,
        quantity: item.quantity,
        category: item.itemDetails.type,
      }));

      if (!tradeState.botItemsAdded)
        await Promise.all([
          this.ctx.gameSessionManager.addItemsToTrade(botId, botItems),
          this.ctx.gameSessionManager.setBotTrade(botId, {
            ...tradeState,
            botItemsAdded: true,
          }),
        ]);
    }

    if (tradeState.expectedItems.length > 0) {
      const itemsNeeded = tradeState.expectedItems
        .map(
          (item) =>
            `${item.quantity}x${this.ctx.itemDetailsCache.getDisplayName(item.name)}`,
        )
        .join(", ");

      this.ctx.gameSessionManager
        .sendUserMessage(
          botId,
          MESSAGE_TYPES.ITEMS_NEEDED,
          username,
          itemsNeeded,
        )
        .catch((err: unknown) =>
          this.logger.error("Failed to send items needed message", err),
        );
    }
    this.ctx.gameSessionManager
      .sendUserMessage(
        botId,
        MESSAGE_TYPES.GENERAL_MESSAGE,
        bot.name,
        "is now busy with a trade.",
      )
      .catch((err: unknown) =>
        this.logger.error("Failed to send general message", err),
      );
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
    botMissingItems: TradeItemWithDetails[],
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
        availableQuantity: item.itemDetails.availableQuantity,
        totalQuantity: item.itemDetails.totalQuantity,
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
        `- ${diagnostic.expectedName} (${diagnostic.expectedType}) need ${diagnostic.expectedQuantity}, db available ${diagnostic.availableQuantity}, db total ${diagnostic.totalQuantity}, snapshot available ${diagnostic.snapshotAvailableQuantity}`,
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
      const inventoryResponse =
        await this.ctx.gameSessionManager.getUserInventory(bot.id, bot.name);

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

    // Fire-and-forget Lua messages and inventory refresh
    void this.ctx.gameSessionManager
      .sendUserMessage(
        botId,
        MESSAGE_TYPES.MISSING_ITEMS,
        userTrade.user.robloxUsername,
        missingItemsText,
      )
      .catch((e: unknown) =>
        this.logger.warn("Failed to send missing items message", e),
      );
    void this.fetchAndUpdateUserInventory(
      botId,
      userTrade.user.robloxUsername,
    ).catch((e: unknown) =>
      this.logger.warn("Failed to refresh user inventory", e),
    );
    // Await only the DB cancellation
    await this.rejectTrade(botId, {
      cancelTradeId: userTrade.id,
      cancelReason: TradeCancelReason.USER_MISSING_ITEMS,
      targetUserId: userTrade.user.robloxUserId,
    });
  }

  private async handleBotMissingItems(
    bot: Bot,
    userTrade: TradeWithAllRelations,
    missingItems: TradeItemWithDetails[],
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
      missingItems: this.formatTradeItems(
        missingItems.map((item) => ({
          name: item.itemDetails.inGameName,
          quantity: item.quantity,
          category: item.itemDetails.type,
        })),
      ),
      missingItemsText,
    });

    // Fire-and-forget Lua message
    void this.ctx.gameSessionManager
      .sendUserMessage(
        bot.id,
        MESSAGE_TYPES.CHAT_MESSAGE,
        userTrade.user.robloxUsername,
        `Sorry, I'm missing the following items: ${missingItemsText}`,
      )
      .catch((e: unknown) =>
        this.logger.warn("Failed to send bot missing items message", e),
      );
    // Await only the DB cancellation
    await this.rejectTrade(bot.id, {
      cancelTradeId: userTrade.id,
      cancelReason: TradeCancelReason.BOT_MISSING_ITEMS,
      targetUserId: userTrade.user.robloxUserId,
    });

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

    // Fire-and-forget Lua message
    void this.ctx.gameSessionManager
      .sendUserMessage(
        bot.id,
        MESSAGE_TYPES.CHAT_MESSAGE,
        userTrade.user.robloxUsername,
        "Sorry, I couldn't verify my inventory right now. Please retry in a moment.",
      )
      .catch((e: unknown) =>
        this.logger.warn("Failed to send inventory unavailable message", e),
      );
    // Await only the DB cancellation
    await this.rejectTrade(bot.id, {
      cancelTradeId: userTrade.id,
      cancelReason: TradeCancelReason.BOT_INVENTORY_UNAVAILABLE,
      targetUserId: userTrade.user.robloxUserId,
    });
  }
}
