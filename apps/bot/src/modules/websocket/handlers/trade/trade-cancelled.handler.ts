import { BotTradeStatus, TradeCancelReason } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import type { BotTradeWithAllRelations } from "../../../trade/trade.types";
import { TradeTimeoutService } from "../../../trade/trade-timeout.service";
import type { TradeCancelledMessage } from "../../schemas";
import { verifyTradeSettlement } from "../../utils/inventory-verification";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

type TradeSettlementVerification = ReturnType<typeof verifyTradeSettlement>;

type TradeSettlementAssessment = {
  outcome:
    | "trade_settled"
    | "partial_settlement"
    | "clean_cancel"
    | "skipped_no_user_snapshot"
    | "skipped_no_bot_snapshot"
    | "verification_failed";
  verification?: TradeSettlementVerification;
  initialUserInventoryEntries?: number;
  currentUserInventoryEntries?: number;
  initialBotInventoryEntries?: number;
  currentBotInventoryEntries?: number;
  error?: string;
  userInventoryError?: string;
  botInventoryError?: string;
};

type InventorySnapshot = Array<{
  quantity: number;
  type: string;
  inGameName: string;
}>;

const MAX_TRADE_HISTORY_ALERT_ENTRIES = 8;
const MAX_TRADE_HISTORY_META_LENGTH = 220;
const MAX_ITEM_CHANGE_ALERT_ENTRIES = 6;
const SETTLEMENT_VERIFICATION_TIMEOUT_MS = 5000;

/**
 * Handles trade cancellation events
 * Gets emitted when a trade is cancelled/declined
 *
 * Before cancelling, verifies whether the expected trade settlement happened
 * by comparing game inventory snapshots for both the user and the bot.
 * If it did, routes to completion instead.
 */
@Injectable()
export class TradeCancelledHandler extends BaseEventHandler<TradeCancelledMessage> {
  readonly eventName = "trade_cancelled";

  constructor(
    ctx: HandlerContext,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
    private readonly tradeTimeoutService: TradeTimeoutService,
  ) {
    super(ctx);
  }

  async handle(message: TradeCancelledMessage): Promise<void> {
    const { botId } = message;
    const currentTradeState =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;
    const tradeState = currentTradeState;
    const botTradeId = message.botTradeId ?? tradeState?.tradeId;

    try {
      this.log(
        "info",
        "Trade cancelled",
        this.buildLogContext({
          message,
          tradeState: currentTradeState,
          extra: {
            resolvedBotTradeId: botTradeId,
          },
        }),
      );

      if (botTradeId) this.tradeTimeoutService.cancelTradeTimeout(botTradeId);

      if (tradeState && botTradeId && tradeState.tradeId === botTradeId) {
        const botTrade =
          await this.ctx.tradeService.getBotTradeById(botTradeId);
        if (!botTrade) {
          throw new Error(
            `No bot trade found in the database for BOT TRADE ID: ${botTradeId}`,
          );
        }

        const settlementAssessment = await Promise.race([
          this.assessTradeSettlement(botId, tradeState),
          new Promise<TradeSettlementAssessment>((resolve) =>
            setTimeout(
              () =>
                resolve({
                  outcome: "verification_failed",
                  error: "Settlement verification timed out",
                }),
              SETTLEMENT_VERIFICATION_TIMEOUT_MS,
            ),
          ),
        ]);

        if (settlementAssessment.outcome === "trade_settled") {
          this.log(
            "info",
            "Trade integrity: expected trade settlement detected after cancellation, completing trade",
            {
              botId,
              parentTradeId: botTrade.trade.id,
              botTradeId,
              databaseUserId: tradeState.userId,
              robloxUserId: tradeState.robloxUserId,
              robloxUsername: tradeState.robloxUsername,
            },
          );
          await this.handleAsCompletion(
            botId,
            tradeState,
            botTrade,
            settlementAssessment,
          );
        } else {
          await this.handleAsCancellation(
            botId,
            tradeState,
            botTrade,
            settlementAssessment,
          );
        }

        this.robloxBlockQueueService.addDelayedBlock(
          Number(tradeState.robloxUserId),
          botId,
        );
        return;
      }

      if (botTradeId) {
        if (tradeState && tradeState.tradeId !== botTradeId) {
          this.log(
            "info",
            "Trade state mismatch on cancellation, using message botTradeId",
            {
              botId,
              currentBotTradeId: tradeState.tradeId,
              messageBotTradeId: botTradeId,
              databaseUserId: tradeState.userId,
              robloxUserId: tradeState.robloxUserId,
              robloxUsername: tradeState.robloxUsername,
            },
          );
        } else {
          this.log(
            "info",
            "No active trade state, handling cancellation via message botTradeId",
            {
              botId,
              messageBotTradeId: botTradeId,
            },
          );
        }

        await this.handleAsCancellationWithoutState(botId, botTradeId);
        return;
      }

      this.log("info", "No active trade state or botTradeId for cancellation", {
        botId,
      });
    } finally {
      if (botTradeId != null)
        this.ctx.gameSessionManager.clearBotTrade(botId, botTradeId);
      this.log("info", "Trade state cleared after handling cancelled event", {
        botId,
        clearedBotTradeId: botTradeId,
        clearedTradeUsername: currentTradeState?.robloxUsername,
      });
    }
  }

  /**
   * Fetches current user + bot inventories from the game and compares them
   * against the trade start snapshots.
   */
  private async assessTradeSettlement(
    botId: string,
    tradeState: TradeState,
  ): Promise<TradeSettlementAssessment> {
    const initialUserInventory = tradeState.gameData?.userInventory;
    if (!initialUserInventory?.length) {
      this.log(
        "info",
        "Trade integrity: no initial user inventory snapshot, skipping verification",
        {
          botId,
          botTradeId: tradeState.tradeId,
          databaseUserId: tradeState.userId,
          robloxUserId: tradeState.robloxUserId,
          robloxUsername: tradeState.robloxUsername,
        },
      );
      return { outcome: "skipped_no_user_snapshot" };
    }

    const initialBotInventory = tradeState.gameData?.botInventory;
    if (!initialBotInventory?.length) {
      this.log(
        "info",
        "Trade integrity: no initial bot inventory snapshot, skipping verification",
        {
          botId,
          botTradeId: tradeState.tradeId,
          databaseUserId: tradeState.userId,
          robloxUserId: tradeState.robloxUserId,
          robloxUsername: tradeState.robloxUsername,
        },
      );
      return { outcome: "skipped_no_bot_snapshot" };
    }

    try {
      const {
        currentUserInventory,
        currentBotInventory,
        userInventoryError,
        botInventoryError,
      } = await this.loadCurrentTradeInventories(botId, tradeState);

      if (!currentUserInventory && !currentBotInventory) {
        const errorMessage =
          [userInventoryError, botInventoryError].filter(Boolean).join(" | ") ||
          "Failed to fetch live user and bot inventories";

        this.log(
          "error",
          "Trade integrity: inventory verification failed, defaulting to cancellation",
          {
            botId,
            botTradeId: tradeState.tradeId,
            databaseUserId: tradeState.userId,
            robloxUserId: tradeState.robloxUserId,
            robloxUsername: tradeState.robloxUsername,
            error: errorMessage,
          },
        );
        return {
          outcome: "verification_failed",
          error: errorMessage,
          userInventoryError,
          botInventoryError,
          initialUserInventoryEntries: initialUserInventory.length,
          initialBotInventoryEntries: initialBotInventory.length,
        };
      }

      const verification = verifyTradeSettlement({
        initialUserInventory,
        currentUserInventory,
        initialBotInventory,
        currentBotInventory,
        expectedUserItems: tradeState.expectedItems,
        expectedBotItems: tradeState.expectedBotItems ?? [],
      });

      const assessment: TradeSettlementAssessment = {
        outcome: verification.tradeSettled
          ? "trade_settled"
          : this.hasPartialSettlementSignals(verification)
            ? "partial_settlement"
            : "clean_cancel",
        verification,
        initialUserInventoryEntries: initialUserInventory.length,
        currentUserInventoryEntries: currentUserInventory?.length,
        initialBotInventoryEntries: initialBotInventory.length,
        currentBotInventoryEntries: currentBotInventory?.length,
      };

      this.log("info", "Trade integrity verification result", {
        botId,
        botTradeId: tradeState.tradeId,
        databaseUserId: tradeState.userId,
        robloxUserId: tradeState.robloxUserId,
        robloxUsername: tradeState.robloxUsername,
        verificationMode: verification.verificationMode,
        integrityOutcome: assessment.outcome,
        tradeSettled: verification.tradeSettled,
        userLostExpectedItems: verification.details.userLostExpectedItems,
        botReceivedExpectedUserItems:
          verification.details.botReceivedExpectedUserItems,
        botLostExpectedItems: verification.details.botLostExpectedItems,
        userReceivedExpectedBotItems:
          verification.details.userReceivedExpectedBotItems,
        userToBotSettled: verification.details.userToBotSettled,
        botToUserSettled: verification.details.botToUserSettled,
        expectedUserItems: this.formatTradeItems(tradeState.expectedItems),
        expectedBotItems: this.formatTradeItems(tradeState.expectedBotItems),
        lastSeenUserOffer: this.formatTradeItems(tradeState.userItems),
        lastSeenBotOffer: this.formatTradeItems(tradeState.botItems),
        userLossChanges: this.formatItemChanges(
          verification.details.userLossChanges,
          verification.details.hasExpectedUserItems,
          verification.details.hasCurrentUserInventory,
          "user inventory unavailable",
        ),
        botReceiptChanges: this.formatItemChanges(
          verification.details.botReceiptChanges,
          verification.details.hasExpectedUserItems,
          verification.details.hasCurrentBotInventory,
          "bot inventory unavailable",
        ),
        botLossChanges: this.formatItemChanges(
          verification.details.botLossChanges,
          verification.details.hasExpectedBotItems,
          verification.details.hasCurrentBotInventory,
          "bot inventory unavailable",
        ),
        userReceiptChanges: this.formatItemChanges(
          verification.details.userReceiptChanges,
          verification.details.hasExpectedBotItems,
          verification.details.hasCurrentUserInventory,
          "user inventory unavailable",
        ),
        initialUserInventoryEntries: assessment.initialUserInventoryEntries,
        currentUserInventoryEntries: assessment.currentUserInventoryEntries,
        initialBotInventoryEntries: assessment.initialBotInventoryEntries,
        currentBotInventoryEntries: assessment.currentBotInventoryEntries,
        userInventoryError,
        botInventoryError,
      });

      return {
        ...assessment,
        userInventoryError,
        botInventoryError,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.log(
        "error",
        "Trade integrity: inventory verification failed, defaulting to cancellation",
        {
          botId,
          botTradeId: tradeState.tradeId,
          databaseUserId: tradeState.userId,
          robloxUserId: tradeState.robloxUserId,
          robloxUsername: tradeState.robloxUsername,
          error: errorMessage,
        },
      );
      return {
        outcome: "verification_failed",
        error: errorMessage,
        initialUserInventoryEntries: initialUserInventory.length,
        initialBotInventoryEntries: initialBotInventory.length,
      };
    }
  }

  private hasPartialSettlementSignals(
    verification: TradeSettlementVerification,
  ): boolean {
    return (
      (verification.details.hasExpectedUserItems &&
        (verification.details.userLostExpectedItems === true ||
          verification.details.botReceivedExpectedUserItems === true)) ||
      (verification.details.hasExpectedBotItems &&
        (verification.details.botLostExpectedItems === true ||
          verification.details.userReceivedExpectedBotItems === true))
    );
  }

  private async loadCurrentTradeInventories(
    botId: string,
    tradeState: TradeState,
  ): Promise<{
    currentUserInventory?: InventorySnapshot;
    currentBotInventory?: InventorySnapshot;
    userInventoryError?: string;
    botInventoryError?: string;
  }> {
    const bot = await this.ctx.botService.database.getBotById(botId);
    if (!bot) throw new Error(`Bot ${botId} not found in database`);

    const [userInventory, botInventory] = await Promise.all([
      this.loadCurrentUserInventory(botId, tradeState.robloxUsername),
      this.loadCurrentBotInventory(botId, bot.name),
    ]);

    return {
      ...userInventory,
      ...botInventory,
    };
  }

  private async loadCurrentUserInventory(
    botId: string,
    username: string,
  ): Promise<{
    currentUserInventory?: InventorySnapshot;
    userInventoryError?: string;
  }> {
    const userInventoryResponse =
      await this.ctx.gameSessionManager.getUserInventory(botId, username);
    if (userInventoryResponse.success && userInventoryResponse.data?.items) {
      return { currentUserInventory: userInventoryResponse.data.items };
    }

    return {
      userInventoryError: `Failed to fetch live user inventory for ${username}: ${
        userInventoryResponse.error ?? "missing inventory data"
      }`,
    };
  }

  private async loadCurrentBotInventory(
    botId: string,
    botName: string,
  ): Promise<{
    currentBotInventory?: InventorySnapshot;
    botInventoryError?: string;
  }> {
    const botInventoryResponse =
      await this.ctx.gameSessionManager.getUserInventory(botId, botName);
    if (botInventoryResponse.success && botInventoryResponse.data?.items) {
      return { currentBotInventory: botInventoryResponse.data.items };
    }

    return {
      botInventoryError: `Failed to fetch live bot inventory for ${botName}: ${
        botInventoryResponse.error ?? "missing inventory data"
      }`,
    };
  }

  /**
   * Normal cancellation flow.
   */
  private async handleAsCancellation(
    botId: string,
    tradeState: TradeState,
    botTrade: BotTradeWithAllRelations,
    settlementAssessment: TradeSettlementAssessment,
  ): Promise<void> {
    const cancellationReason = this.resolveCancellationReason(tradeState);

    await Promise.all([
      this.ctx.tradeService.cancelEntireTrade(
        botTrade.trade.id,
        cancellationReason,
      ),
      this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.TRADE_CANCELLED,
        botTrade.trade.user.robloxUsername,
      ),
    ]);

    this.log("info", "Trade declined and cancelled", {
      botId,
      parentTradeId: botTrade.trade.id,
      botTradeId: botTrade.id,
      databaseUserId: tradeState.userId,
      robloxUserId: tradeState.robloxUserId,
      robloxUsername: tradeState.robloxUsername,
      cancellationReason,
      integrityOutcome: settlementAssessment.outcome,
    });

    if (
      !this.shouldNotifyTradeIntegrityAssessment(
        tradeState,
        settlementAssessment,
      )
    ) {
      this.log("info", "Trade integrity alert suppressed", {
        botId,
        parentTradeId: botTrade.trade.id,
        botTradeId: botTrade.id,
        databaseUserId: tradeState.userId,
        robloxUserId: tradeState.robloxUserId,
        robloxUsername: tradeState.robloxUsername,
        cancellationReason,
        integrityOutcome: settlementAssessment.outcome,
        integrityError: settlementAssessment.error,
      });
      return;
    }

    await this.notifyTradeIntegrityAssessment(
      botId,
      tradeState,
      botTrade,
      settlementAssessment,
    );
  }

  /**
   * Completion flow (full expected trade settlement detected despite cancellation signal).
   */
  private async handleAsCompletion(
    botId: string,
    tradeState: TradeState,
    botTrade: BotTradeWithAllRelations,
    settlementAssessment: TradeSettlementAssessment,
  ): Promise<void> {
    await Promise.all([
      this.ctx.tradeService
        .completeBotTrade(botTrade.id, botId)
        .then(() => {
          this.log(
            "info",
            "Trade integrity: bot trade completed after cancelled signal",
            {
              botId,
              parentTradeId: botTrade.trade.id,
              botTradeId: botTrade.id,
              databaseUserId: tradeState.userId,
              robloxUserId: tradeState.robloxUserId,
              robloxUsername: tradeState.robloxUsername,
            },
          );
        })
        .catch((error: unknown) => {
          this.log("error", "Trade integrity: failed to complete bot trade", {
            botId,
            parentTradeId: botTrade.trade.id,
            botTradeId: botTrade.id,
            databaseUserId: tradeState.userId,
            robloxUserId: tradeState.robloxUserId,
            robloxUsername: tradeState.robloxUsername,
            error: error instanceof Error ? error.message : String(error),
          });
          this.ctx.notificationService.sendDiscordNotification(
            [
              `**CRITICAL: Settlement Recovery Failed — Items Moved But DB Not Updated**`,
              `- **Bot ID:** ${botId}`,
              `- **Parent Trade ID:** ${botTrade.trade.id}`,
              `- **Bot Trade ID:** ${botTrade.id}`,
              `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
              `- **Error:** ${error instanceof Error ? error.message : String(error)}`,
            ].join("\n"),
            TRADE_INTEGRITY_WEBHOOK,
          );
        }),
      this.fetchAndUpdateUserInventory(botId, tradeState.robloxUsername),
      this.informIfMoreTrades(tradeState, botId),
      this.notifyTradeIntegrityAssessment(
        botId,
        tradeState,
        botTrade,
        settlementAssessment,
      ),
    ]);
  }

  /**
   * Cancellation flow when in-memory state is missing.
   */
  private async handleAsCancellationWithoutState(
    botId: string,
    botTradeId: number,
  ): Promise<void> {
    const botTrade = await this.ctx.tradeService.getBotTradeById(botTradeId);
    if (!botTrade) {
      this.log("error", "No bot trade found for cancellation without state", {
        botId,
        botTradeId,
      });
      return;
    }

    const user = botTrade.trade.user;

    if (botTrade.status === BotTradeStatus.COMPLETED) {
      this.log(
        "info",
        "Ignoring cancelled event for already completed bot trade",
        {
          botId,
          parentTradeId: botTrade.trade.id,
          botTradeId,
          databaseUserId: user.id,
          robloxUserId: user.robloxUserId,
          robloxUsername: user.robloxUsername,
        },
      );
      this.robloxBlockQueueService.addDelayedBlock(
        Number(user.robloxUserId),
        botId,
      );
      return;
    }

    await Promise.all([
      this.ctx.tradeService.cancelEntireTrade(
        botTrade.trade.id,
        TradeCancelReason.DECLINED_IN_GAME,
      ),
      this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.TRADE_CANCELLED,
        user.robloxUsername,
      ),
    ]);

    this.robloxBlockQueueService.addDelayedBlock(
      Number(user.robloxUserId),
      botId,
    );

    this.log("info", "Trade declined and cancelled without in-memory state", {
      botId,
      parentTradeId: botTrade.trade.id,
      botTradeId,
      databaseUserId: user.id,
      robloxUserId: user.robloxUserId,
      robloxUsername: user.robloxUsername,
    });
  }

  private async notifyTradeIntegrityAssessment(
    botId: string,
    tradeState: TradeState,
    botTrade: BotTradeWithAllRelations,
    settlementAssessment: TradeSettlementAssessment,
  ): Promise<void> {
    const lines = [
      `**${this.getTradeIntegrityAlertTitle(settlementAssessment)}**`,
      this.getTradeIntegrityAlertDescription(settlementAssessment),
      "",
      "**Summary**",
      `- **Assessment:** ${this.getTradeIntegritySummary(settlementAssessment)}`,
      `- **Route:** ${this.getTradeIntegrityRouteLabel(settlementAssessment.outcome)}`,
      `- **Cancellation Reason:** ${this.resolveCancellationReason(tradeState)}`,
      "",
      "**Context**",
      `- **Bot ID:** ${botId}`,
      `- **Parent Trade ID:** ${botTrade.trade.id}`,
      `- **Bot Trade ID:** ${botTrade.id}`,
      `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
      `- **User ID:** ${tradeState.userId}`,
      `- **Outcome:** ${settlementAssessment.outcome}`,
      "",
      "**Trade Items**",
      `- **Expected User Items:** ${this.formatTradeItems(tradeState.expectedItems)}`,
      `- **Expected Bot Items:** ${this.formatTradeItems(tradeState.expectedBotItems)}`,
      `- **Last Seen User Offer:** ${this.formatTradeItems(tradeState.userItems)}`,
      `- **Last Seen Bot Offer:** ${this.formatTradeItems(tradeState.botItems)}`,
    ];

    if (settlementAssessment.verification) {
      const { details } = settlementAssessment.verification;
      lines.push("");
      lines.push("**Settlement Check**");
      lines.push(
        `- **Verification Mode:** ${settlementAssessment.verification.verificationMode}`,
      );
      lines.push(
        `- **tradeSettled:** ${settlementAssessment.verification.tradeSettled}`,
      );
      lines.push(
        `- **User -> Bot:** ${this.formatSettlementLegStatus(
          details.hasExpectedUserItems,
          "userLost",
          details.userLostExpectedItems,
          "botReceived",
          details.botReceivedExpectedUserItems,
          details.userToBotSettled,
        )}`,
      );
      lines.push(
        `- **Bot -> User:** ${this.formatSettlementLegStatus(
          details.hasExpectedBotItems,
          "botLost",
          details.botLostExpectedItems,
          "userReceived",
          details.userReceivedExpectedBotItems,
          details.botToUserSettled,
        )}`,
      );

      lines.push(
        `- **User Inventory Loss Deltas:** ${this.formatItemChanges(
          details.userLossChanges,
          details.hasExpectedUserItems,
          details.hasCurrentUserInventory,
          "user inventory unavailable",
          MAX_ITEM_CHANGE_ALERT_ENTRIES,
        )}`,
      );
      lines.push(
        `- **Bot Inventory Receipt Deltas:** ${this.formatItemChanges(
          details.botReceiptChanges,
          details.hasExpectedUserItems,
          details.hasCurrentBotInventory,
          "bot inventory unavailable",
          MAX_ITEM_CHANGE_ALERT_ENTRIES,
        )}`,
      );
      lines.push(
        `- **Bot Inventory Loss Deltas:** ${this.formatItemChanges(
          details.botLossChanges,
          details.hasExpectedBotItems,
          details.hasCurrentBotInventory,
          "bot inventory unavailable",
          MAX_ITEM_CHANGE_ALERT_ENTRIES,
        )}`,
      );
      lines.push(
        `- **User Inventory Receipt Deltas:** ${this.formatItemChanges(
          details.userReceiptChanges,
          details.hasExpectedBotItems,
          details.hasCurrentUserInventory,
          "user inventory unavailable",
          MAX_ITEM_CHANGE_ALERT_ENTRIES,
        )}`,
      );

      const observations = this.buildTradeIntegrityObservations(details);
      if (observations.length > 0) {
        lines.push(`- **Observations:** ${observations.join(" | ")}`);
      }
    }

    if (
      settlementAssessment.userInventoryError ||
      settlementAssessment.botInventoryError
    ) {
      lines.push("");
      lines.push("**Verification Gaps**");
      if (settlementAssessment.userInventoryError) {
        lines.push(
          `- **User Inventory:** ${settlementAssessment.userInventoryError}`,
        );
      }
      if (settlementAssessment.botInventoryError) {
        lines.push(
          `- **Bot Inventory:** ${settlementAssessment.botInventoryError}`,
        );
      }
    }

    if (settlementAssessment.error) {
      lines.push("");
      lines.push("**Failure**");
      lines.push(`- **Error:** ${settlementAssessment.error}`);
    }

    if (settlementAssessment.initialUserInventoryEntries !== undefined) {
      if (!lines.includes("**Inventory Footprint**")) {
        lines.push("");
        lines.push("**Inventory Footprint**");
      }
      lines.push(
        `- **User Inventory Entries:** ${settlementAssessment.initialUserInventoryEntries} -> ${
          settlementAssessment.currentUserInventoryEntries ?? "n/a"
        }`,
      );
    }

    if (settlementAssessment.initialBotInventoryEntries !== undefined) {
      if (!lines.includes("**Inventory Footprint**")) {
        lines.push("");
        lines.push("**Inventory Footprint**");
      }
      lines.push(
        `- **Bot Inventory Entries:** ${settlementAssessment.initialBotInventoryEntries} -> ${
          settlementAssessment.currentBotInventoryEntries ?? "n/a"
        }`,
      );
    }

    lines.push("");
    lines.push("**Recent Bot Timeline**");
    lines.push(`\`\`\`\n${this.formatTradeHistoryForDiscord(botId)}\n\`\`\``);

    await this.ctx.notificationService.sendDiscordNotification(
      lines.join("\n"),
      TRADE_INTEGRITY_WEBHOOK,
    );
  }

  private getTradeIntegrityAlertTitle(
    settlementAssessment: TradeSettlementAssessment,
  ): string {
    if (
      settlementAssessment.outcome === "partial_settlement" &&
      settlementAssessment.verification
    ) {
      const { details } = settlementAssessment.verification;
      if (
        details.userLostExpectedItems === true &&
        details.botReceivedExpectedUserItems !== true
      ) {
        return "Trade Integrity Warning: User Loss Signal";
      }
      if (
        details.botReceivedExpectedUserItems === true &&
        details.userLostExpectedItems !== true
      ) {
        return "Trade Integrity Warning: Bot Receipt Signal";
      }
      if (
        details.botLostExpectedItems === true &&
        details.userReceivedExpectedBotItems !== true
      ) {
        return "Trade Integrity Warning: Bot Loss Signal";
      }
      if (
        details.userReceivedExpectedBotItems === true &&
        details.botLostExpectedItems !== true
      ) {
        return "Trade Integrity Warning: User Receipt Signal";
      }
    }

    switch (settlementAssessment.outcome) {
      case "trade_settled":
        return "Trade Integrity Recovery";
      case "partial_settlement":
        return "Trade Integrity Warning";
      case "skipped_no_user_snapshot":
      case "skipped_no_bot_snapshot":
        return "Trade Integrity Blind Spot";
      case "verification_failed":
        return "Trade Integrity Verification Failed";
      case "clean_cancel":
        return "Trade Cancelled Cleanly";
    }
  }

  private getTradeIntegrityAlertDescription(
    settlementAssessment: TradeSettlementAssessment,
  ): string {
    switch (settlementAssessment.outcome) {
      case "trade_settled":
        return "trade_cancelled arrived, but live game inventories show the expected settlement. Completing trade instead.";
      case "partial_settlement":
        return "trade_cancelled resolved as cancellation, but partial settlement signals were detected in live game inventories.";
      case "skipped_no_user_snapshot":
        return "trade_cancelled could not be verified because the initial user inventory snapshot was missing.";
      case "skipped_no_bot_snapshot":
        return "trade_cancelled could not be verified because the initial bot inventory snapshot was missing.";
      case "verification_failed":
        return "trade_cancelled could not be verified because live inventory loading or comparison failed.";
      case "clean_cancel":
        return "trade_cancelled resolved as a clean cancellation with no settlement signals.";
    }
  }

  private buildTradeIntegrityObservations(
    details: TradeSettlementVerification["details"],
  ): string[] {
    const observations: string[] = [];

    if (
      details.hasExpectedUserItems &&
      details.userLostExpectedItems === true &&
      details.botReceivedExpectedUserItems === false
    ) {
      observations.push(
        "User appears to have lost expected user items, but bot inventory did not gain them",
      );
    }
    if (
      details.hasExpectedUserItems &&
      details.userLostExpectedItems === false &&
      details.botReceivedExpectedUserItems === true
    ) {
      observations.push(
        "Bot inventory gained expected user items, but user inventory did not show matching loss",
      );
    }
    if (
      details.hasExpectedUserItems &&
      details.userLostExpectedItems === null &&
      details.botReceivedExpectedUserItems === true
    ) {
      observations.push(
        "Bot inventory gained expected user items, but user inventory was unavailable for verification",
      );
    }
    if (
      details.hasExpectedUserItems &&
      details.userLostExpectedItems === true &&
      details.botReceivedExpectedUserItems === null
    ) {
      observations.push(
        "User inventory lost expected user items, but bot inventory was unavailable for verification",
      );
    }
    if (
      details.hasExpectedBotItems &&
      details.botLostExpectedItems === true &&
      details.userReceivedExpectedBotItems === false
    ) {
      observations.push(
        "Bot appears to have lost expected bot items, but user inventory did not gain them",
      );
    }
    if (
      details.hasExpectedBotItems &&
      details.botLostExpectedItems === false &&
      details.userReceivedExpectedBotItems === true
    ) {
      observations.push(
        "User inventory gained expected bot items, but bot inventory did not show matching loss",
      );
    }
    if (
      details.hasExpectedBotItems &&
      details.botLostExpectedItems === true &&
      details.userReceivedExpectedBotItems === null
    ) {
      observations.push(
        "Bot inventory lost expected bot items, but user inventory was unavailable for verification",
      );
    }
    if (
      details.hasExpectedBotItems &&
      details.botLostExpectedItems === null &&
      details.userReceivedExpectedBotItems === true
    ) {
      observations.push(
        "User inventory gained expected bot items, but bot inventory was unavailable for verification",
      );
    }
    if (
      details.hasExpectedUserItems &&
      details.hasExpectedBotItems &&
      details.userToBotSettled === true &&
      details.botToUserSettled === false
    ) {
      observations.push(
        "User-to-bot leg appears settled, but bot-to-user leg does not",
      );
    }
    if (
      details.hasExpectedUserItems &&
      details.hasExpectedBotItems &&
      details.userToBotSettled === false &&
      details.botToUserSettled === true
    ) {
      observations.push(
        "Bot-to-user leg appears settled, but user-to-bot leg does not",
      );
    }

    return observations;
  }

  private getTradeIntegritySummary(
    settlementAssessment: TradeSettlementAssessment,
  ): string {
    const verification = settlementAssessment.verification;
    if (!verification) {
      switch (settlementAssessment.outcome) {
        case "skipped_no_user_snapshot":
          return "Initial user inventory snapshot was missing, so this cancellation could not be verified.";
        case "skipped_no_bot_snapshot":
          return "Initial bot inventory snapshot was missing, so this cancellation could not be verified.";
        case "verification_failed":
          return "Live inventory verification failed, so the trade was kept on the cancellation path.";
        case "clean_cancel":
          return "No settlement verification signals were recorded for the expected trade items.";
        case "partial_settlement":
        case "trade_settled":
          return "Verification details were not available.";
      }
    }

    if (verification.tradeSettled) {
      return "Live user and bot inventories both matched the expected settlement for this trade.";
    }

    const observations = this.buildTradeIntegrityObservations(
      verification.details,
    );
    if (observations.length > 0) return observations[0];

    return "Live inventories showed some movement for the expected trade items, but not a fully matched settlement.";
  }

  private resolveCancellationReason(
    tradeState?: TradeState | null,
  ): TradeCancelReason {
    return tradeState?.cancellationReason ?? TradeCancelReason.DECLINED_IN_GAME;
  }

  private shouldNotifyTradeIntegrityAssessment(
    tradeState: TradeState,
    settlementAssessment: TradeSettlementAssessment,
  ): boolean {
    switch (settlementAssessment.outcome) {
      case "trade_settled":
      case "partial_settlement":
        return true;
      case "clean_cancel":
        return false;
      case "skipped_no_user_snapshot":
      case "skipped_no_bot_snapshot":
        return this.hasObservedTradeOffers(tradeState);
      case "verification_failed":
        if (
          this.isExpectedPlayerLeftVerificationBlindSpot(
            tradeState,
            settlementAssessment,
          )
        ) {
          return false;
        }

        return this.hasObservedTradeOffers(tradeState);
    }
  }

  private hasObservedTradeOffers(tradeState: TradeState): boolean {
    return tradeState.userItems.length > 0 || tradeState.botItems.length > 0;
  }

  private isExpectedPlayerLeftVerificationBlindSpot(
    tradeState: TradeState,
    settlementAssessment: TradeSettlementAssessment,
  ): boolean {
    if (tradeState.cancellationReason !== TradeCancelReason.PLAYER_LEFT)
      return false;
    if (settlementAssessment.outcome !== "verification_failed") return false;
    if (!settlementAssessment.error) return false;

    return settlementAssessment.error.includes(
      `Player not found by username: ${tradeState.robloxUsername}`,
    );
  }

  private getTradeIntegrityRouteLabel(
    outcome: TradeSettlementAssessment["outcome"],
  ): string {
    switch (outcome) {
      case "trade_settled":
        return "trade_cancelled signal recovered as completion";
      case "clean_cancel":
      case "partial_settlement":
      case "skipped_no_user_snapshot":
      case "skipped_no_bot_snapshot":
      case "verification_failed":
        return "trade_cancelled kept on cancellation path";
    }
  }

  private formatSettlementLegStatus(
    hasExpectedItems: boolean,
    leftLabel: string,
    leftValue: boolean | null,
    rightLabel: string,
    rightValue: boolean | null,
    settled: boolean | null,
  ): string {
    if (!hasExpectedItems) return "n/a (no expected items)";

    return `${leftLabel}=${this.formatVerificationSignal(leftValue)} | ${rightLabel}=${this.formatVerificationSignal(rightValue)} | settled=${this.formatVerificationSignal(settled)}`;
  }

  private formatItemChanges(
    changes: Array<{
      name: string;
      category: string;
      expected: number;
      actual: number;
    }>,
    hasExpectedItems: boolean,
    isAvailable: boolean,
    unavailableLabel: string,
    limit = changes.length,
  ): string {
    if (!hasExpectedItems) return "n/a (no expected items)";
    if (!isAvailable) return `unavailable (${unavailableLabel})`;
    if (changes.length === 0) return "none";

    const visibleChanges = changes
      .slice(0, limit)
      .map(
        (change) =>
          `${change.name} [${change.category}] expected ${change.expected}, actual ${change.actual}`,
      );
    const hiddenChangeCount = changes.length - visibleChanges.length;
    if (hiddenChangeCount > 0)
      visibleChanges.push(`+${hiddenChangeCount} more`);

    return visibleChanges.map((change) => change).join("; ");
  }

  private formatTradeHistoryForDiscord(botId: string): string {
    const history = this.ctx.gameSessionManager.getTradeHistory(botId);
    if (history.length === 0) return "No trade history";

    const recentHistory = history.slice(-MAX_TRADE_HISTORY_ALERT_ENTRIES);
    const lines =
      history.length > recentHistory.length
        ? [`... ${history.length - recentHistory.length} older events omitted`]
        : [];

    lines.push(
      ...recentHistory.map((entry) => {
        const at = new Date(entry.ts).toISOString();
        const meta = entry.meta ? JSON.stringify(entry.meta) : "";
        const metaSuffix =
          meta.length > MAX_TRADE_HISTORY_META_LENGTH
            ? ` ${meta.slice(0, MAX_TRADE_HISTORY_META_LENGTH - 3)}...`
            : meta
              ? ` ${meta}`
              : "";

        return `${at} ${entry.event}${metaSuffix}`;
      }),
    );

    return lines.join("\n");
  }

  private formatVerificationSignal(signal: boolean | null): string {
    if (signal === null) return "unknown";
    return signal ? "yes" : "no";
  }

  async validate(message: TradeCancelledMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade cancelled message");
      return false;
    }

    return true;
  }
}
