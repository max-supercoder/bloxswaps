import {
  depositCancelCascades,
  isDepositLeg,
  MESSAGE_TYPES,
} from "@bloxswaps/common";
import type { Bot, BotTrade } from "@bloxswaps/database";
import { BotTradeStatus, TradeCancelReason } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import type { BotTradeWithAllRelations } from "../../../trade/trade.types";
import { TradeTimeoutService } from "../../../trade/trade-timeout.service";
import type { TradeCancelledMessage } from "../../schemas";
import {
  collectItemsToCheck,
  hasAnyMovement,
  type InventoryVerificationResult,
  verifyTradeSettlement,
} from "../../utils/inventory-verification";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

type TradeSettlementVerification = InventoryVerificationResult;

type TradeSettlementAssessment = {
  outcome:
    | "trade_settled"
    | "partial_settlement"
    | "clean_cancel"
    | "skipped_no_user_snapshot"
    | "skipped_no_bot_snapshot"
    | "verification_failed";
  verification?: TradeSettlementVerification;
  initialBotInventoryEntries?: number;
  itemsChecked?: number;
  error?: string;
};

const MAX_TRADE_HISTORY_ALERT_ENTRIES = 8;
const MAX_TRADE_HISTORY_META_LENGTH = 220;
const MAX_ITEM_CHANGE_ALERT_ENTRIES = 6;
const SETTLEMENT_VERIFICATION_TIMEOUT_MS = 5000;

/**
 * Handles trade cancellation events
 * Gets emitted when a trade is cancelled/declined
 *
 * Before cancelling, verifies whether the expected trade settlement happened
 * by checking the bot's current inventory quantities for the specific items
 * involved in the trade (targeted bot-only lookup, not full inventory fetch).
 * If settlement is detected, routes to completion instead.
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

    if (message.transferId != null) {
      await this.ctx.transferSession.cancelled(message.transferId, botId);
      return;
    }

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

        const settlementAssessment = await this.runSettlementAssessment(
          botId,
          tradeState,
        );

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
          await this.handleSettlementRecheck(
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
          this.deleteSettlementJournalOnCleanCancel(
            botId,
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

  // Timeout-wrap so a hung game lookup never stalls the per-bot queue.
  private async runSettlementAssessment(
    botId: Bot["id"],
    tradeState: TradeState,
  ): Promise<TradeSettlementAssessment> {
    return Promise.race([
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
  }

  // Re-verify before promoting cancel→complete; alert and fall back to cancel if the recheck disagrees.
  private async handleSettlementRecheck(
    botId: Bot["id"],
    tradeState: TradeState,
    botTrade: BotTradeWithAllRelations,
    firstAssessment: TradeSettlementAssessment,
  ): Promise<void> {
    const recheck = await this.runSettlementAssessment(botId, tradeState);
    if (recheck.outcome !== "trade_settled") {
      void this.ctx.notificationService
        .sendDiscordNotification(
          [
            `**CRITICAL: Settlement Recheck Failed Before Completion**`,
            `- **Bot ID:** ${botId}`,
            `- **Parent Trade ID:** ${botTrade.trade.id}`,
            `- **Bot Trade ID:** ${botTrade.id}`,
            `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
            `- **First Outcome:** ${firstAssessment.outcome}`,
            `- **Recheck Outcome:** ${recheck.outcome}`,
            `- **Recheck Error:** ${recheck.error ?? "n/a"}`,
          ].join("\n"),
          TRADE_INTEGRITY_WEBHOOK,
        )
        .catch(() => {});
      await this.handleAsCancellation(botId, tradeState, botTrade, recheck);
      return;
    }

    await this.handleAsCompletion(botId, tradeState, botTrade, recheck);
  }

  /**
   * Performs a targeted bot-only inventory check for the specific items
   * involved in the trade, then compares against the initial bot snapshot
   * using quantity deltas.
   */
  private async assessTradeSettlement(
    botId: Bot["id"],
    tradeState: TradeState,
  ): Promise<TradeSettlementAssessment> {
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

    const expectedUserItems = tradeState.expectedItems ?? [];
    const expectedBotItems = tradeState.expectedBotItems ?? [];

    if (expectedUserItems.length === 0 && expectedBotItems.length === 0) {
      return { outcome: "clean_cancel" };
    }

    // Collect unique items to check (both directions, keyed by name:category)
    const itemsToCheck = collectItemsToCheck(
      expectedUserItems,
      expectedBotItems,
    );

    try {
      const response =
        await this.ctx.gameSessionManager.getBotInventoryQuantities(
          botId,
          itemsToCheck,
        );

      if (!response.success || !response.data?.quantities) {
        const errorMessage =
          response.error ?? "Targeted inventory lookup returned no data";
        this.log(
          "error",
          "Trade integrity: targeted inventory lookup failed, defaulting to cancellation",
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
          initialBotInventoryEntries: initialBotInventory.length,
          itemsChecked: itemsToCheck.length,
        };
      }

      const verification = verifyTradeSettlement({
        initialBotInventory,
        currentBotQuantities: response.data.quantities,
        expectedUserItems,
        expectedBotItems,
      });

      const assessment: TradeSettlementAssessment = {
        outcome: verification.tradeSettled
          ? "trade_settled"
          : this.hasPartialSettlementSignals(verification)
            ? "partial_settlement"
            : "clean_cancel",
        verification,
        initialBotInventoryEntries: initialBotInventory.length,
        itemsChecked: itemsToCheck.length,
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
        botReceivedExpectedUserItems:
          verification.details.botReceivedExpectedUserItems,
        botLostExpectedItems: verification.details.botLostExpectedItems,
        userToBotSettled: verification.details.userToBotSettled,
        botToUserSettled: verification.details.botToUserSettled,
        expectedUserItems: this.formatTradeItems(tradeState.expectedItems),
        expectedBotItems: this.formatTradeItems(tradeState.expectedBotItems),
        lastSeenUserOffer: this.formatTradeItems(tradeState.userItems),
        lastSeenBotOffer: this.formatTradeItems(tradeState.botItems),
        botReceiptChanges: this.formatItemChanges(
          verification.details.botReceiptChanges,
          verification.details.hasExpectedUserItems,
          true,
          "bot inventory unavailable",
        ),
        botLossChanges: this.formatItemChanges(
          verification.details.botLossChanges,
          verification.details.hasExpectedBotItems,
          true,
          "bot inventory unavailable",
        ),
        initialBotInventoryEntries: assessment.initialBotInventoryEntries,
        itemsChecked: assessment.itemsChecked,
      });

      return assessment;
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
        initialBotInventoryEntries: initialBotInventory.length,
      };
    }
  }

  /**
   * The bot's pending journal entry for this leg is now provably resolvable: this assessment ran
   * in-window, against a baseline the bot took at trade start and has not traded against since.
   * Only a VERIFIED clean_cancel qualifies — a `clean_cancel` with no `verification` short-circuited
   * without ever reading the inventory, and deleting the only witness of a possible item move on
   * that basis would be a permanent, silent loss.
   *
   * Fire-and-forget: the delete is a side-effect, and a failed round-trip just leaves the file for
   * the next replay sweep.
   */
  private deleteSettlementJournalOnCleanCancel(
    botId: Bot["id"],
    botTrade: BotTradeWithAllRelations,
    settlementAssessment: TradeSettlementAssessment,
  ): void {
    if (settlementAssessment.outcome !== "clean_cancel") return;
    if (!settlementAssessment.verification) return;

    void this.ctx.gameSessionManager
      .deleteSettlementJournal(botId, {
        kind: "trade",
        botTradeId: botTrade.id,
      })
      .catch((error: unknown) =>
        this.log(
          "warn",
          "Failed to delete settlement journal after clean cancel",
          {
            botId,
            botTradeId: botTrade.id,
            error: error instanceof Error ? error.message : String(error),
          },
        ),
      );
  }

  private hasPartialSettlementSignals(
    verification: TradeSettlementVerification,
  ): boolean {
    const { details } = verification;

    const botReceivedSomething =
      details.hasExpectedUserItems && hasAnyMovement(details.botReceiptChanges);

    const botLostSomething =
      details.hasExpectedBotItems && hasAnyMovement(details.botLossChanges);

    return botReceivedSomething || botLostSomething;
  }

  /**
   * Normal cancellation flow.
   */
  private async handleAsCancellation(
    botId: Bot["id"],
    tradeState: TradeState,
    botTrade: BotTradeWithAllRelations,
    settlementAssessment: TradeSettlementAssessment,
  ): Promise<void> {
    const cancellationReason = this.resolveCancellationReason(tradeState);

    await Promise.all([
      this.cancelDeclinedLeg(botTrade, cancellationReason),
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

    // Discord alert is a side-effect — don't hold the per-bot queue slot for a webhook that may be rate-limited.
    void this.notifyTradeIntegrityAssessment(
      botId,
      tradeState,
      botTrade,
      settlementAssessment,
    ).catch((error: unknown) =>
      this.log("error", "Failed to send trade integrity alert", {
        botId,
        error,
      }),
    );
  }

  // A declined leg cancels only itself — withdraws are independent. Declining the deposit tears down
  // the whole trade only when the user can't fund the remaining withdrawals without its credit.
  private async cancelDeclinedLeg(
    botTrade: BotTradeWithAllRelations,
    reason: TradeCancelReason,
  ): Promise<void> {
    const cascades =
      isDepositLeg(botTrade) &&
      depositCancelCascades(
        botTrade.trade.user.siteBalance,
        botTrade.trade.appItemsValue,
      );
    if (cascades) {
      await this.ctx.tradeService.cancelTradeFromLeg(botTrade.id, reason);
      return;
    }
    await this.ctx.tradeService.cancelLeg(botTrade.id, reason);
  }

  /**
   * Completion flow (full expected trade settlement detected despite a cancellation signal).
   *
   * The signal arrived but this bot's leg actually settled, so we promote it to COMPLETED and
   * leave the sibling legs IN_PROGRESS. Withdraws are independent and done in any order, so a
   * decline on one leg is not an abandonment of the others — the user can still complete them,
   * and the cleanup reaper cancels any they abandon. completeBotTrade finalizes the parent to
   * COMPLETED once the last leg lands.
   */
  private async handleAsCompletion(
    botId: Bot["id"],
    tradeState: TradeState,
    botTrade: BotTradeWithAllRelations,
    settlementAssessment: TradeSettlementAssessment,
  ): Promise<void> {
    // Completing this leg is the only critical work. Inventory refresh, "more trades" messaging,
    // and the integrity alert are side-effects — fire-and-forget so a slow emulator round-trip or
    // rate-limited webhook can't hold the per-bot queue slot.
    await this.ctx.tradeService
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
        void this.ctx.notificationService
          .sendDiscordNotification(
            [
              `**CRITICAL: Settlement Recovery Failed — Items Moved But DB Not Updated**`,
              `- **Bot ID:** ${botId}`,
              `- **Parent Trade ID:** ${botTrade.trade.id}`,
              `- **Bot Trade ID:** ${botTrade.id}`,
              `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})`,
              `- **Error:** ${error instanceof Error ? error.message : String(error)}`,
            ].join("\n"),
            TRADE_INTEGRITY_WEBHOOK,
          )
          .catch(() => {});
      });

    void this.fetchAndUpdateUserInventory(
      botId,
      tradeState.userId,
      tradeState.robloxUsername,
    ).catch((error: unknown) =>
      this.log("error", "Failed to refresh user inventory", { botId, error }),
    );
    void this.informIfMoreTrades(tradeState, botId).catch((error: unknown) =>
      this.log("error", "Failed to inform of more trades", { botId, error }),
    );
    void this.notifyTradeIntegrityAssessment(
      botId,
      tradeState,
      botTrade,
      settlementAssessment,
    ).catch((error: unknown) =>
      this.log("error", "Failed to send trade integrity alert", {
        botId,
        error,
      }),
    );
  }

  /**
   * Cancellation flow when in-memory state is missing.
   */
  private async handleAsCancellationWithoutState(
    botId: Bot["id"],
    botTradeId: BotTrade["id"],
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
      this.cancelDeclinedLeg(botTrade, TradeCancelReason.DECLINED_IN_GAME),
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
    botId: Bot["id"],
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
      lines.push("**Settlement Check (Bot-Only Targeted)**");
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

      const observations = this.buildTradeIntegrityObservations(details);
      if (observations.length > 0) {
        lines.push(`- **Observations:** ${observations.join(" | ")}`);
      }
    }

    if (settlementAssessment.error) {
      lines.push("");
      lines.push("**Failure**");
      lines.push(`- **Error:** ${settlementAssessment.error}`);
    }

    if (settlementAssessment.initialBotInventoryEntries !== undefined) {
      lines.push("");
      lines.push("**Inventory Footprint**");
      lines.push(
        `- **Initial Bot Inventory Entries:** ${settlementAssessment.initialBotInventoryEntries}`,
      );
      if (settlementAssessment.itemsChecked !== undefined) {
        lines.push(
          `- **Items Checked (targeted):** ${settlementAssessment.itemsChecked}`,
        );
      }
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
        details.botReceivedExpectedUserItems === true &&
        details.botLostExpectedItems !== true
      ) {
        return "Trade Integrity Warning: Bot Receipt Signal";
      }
      if (
        details.botLostExpectedItems === true &&
        details.botReceivedExpectedUserItems !== true
      ) {
        return "Trade Integrity Warning: Bot Loss Signal";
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
        return "trade_cancelled arrived, but targeted bot inventory check shows the expected settlement. Completing trade instead.";
      case "partial_settlement":
        return "trade_cancelled resolved as cancellation, but partial settlement signals were detected in the bot's inventory.";
      case "skipped_no_user_snapshot":
        return "trade_cancelled could not be verified because the initial user inventory snapshot was missing.";
      case "skipped_no_bot_snapshot":
        return "trade_cancelled could not be verified because the initial bot inventory snapshot was missing.";
      case "verification_failed":
        return "trade_cancelled could not be verified because the targeted inventory lookup failed.";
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
          return "Targeted inventory lookup failed, so the trade was kept on the cancellation path.";
        case "clean_cancel":
          return "No settlement verification signals were recorded for the expected trade items.";
        case "partial_settlement":
        case "trade_settled":
          return "Verification details were not available.";
      }
    }

    if (verification.tradeSettled) {
      return "Targeted bot inventory check matched the expected settlement for this trade.";
    }

    const observations = this.buildTradeIntegrityObservations(
      verification.details,
    );
    if (observations.length > 0) return observations[0];

    return "Bot inventory showed some movement for the expected trade items, but not a fully matched settlement.";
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
        return this.hasObservedTradeOffers(tradeState);
    }
  }

  private hasObservedTradeOffers(tradeState: TradeState): boolean {
    return tradeState.userItems.length > 0 || tradeState.botItems.length > 0;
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
    changes: TradeSettlementVerification["details"]["botReceiptChanges"],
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

  private formatTradeHistoryForDiscord(botId: Bot["id"]): string {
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
