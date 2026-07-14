import {
  type BotTrade,
  BotTradeStatus,
  type Trade,
  TradeCancelReason,
} from "@bloxswaps/database";
import type { PrismaService } from "@bloxswaps/nest";
import { Logger } from "@nestjs/common";
import {
  type TaskResult,
  TaskStatus,
  type TradeTimeoutContext,
} from "../../common/types/task.types";
import { sendDiscordNotification } from "../../common/utils/discord-notification";
import { TRADE_INTEGRITY_WEBHOOK } from "../../constants/webhook.constants";
import type { TradeService } from "../trade/trade.service";
import type { GameSessionManagerService } from "../websocket/game-session-manager.service";
import { BaseTask } from "./base.task";

/**
 * Trade Timeout Task
 * Handles cancelling trades that exceed the timeout period
 * Includes race condition prevention between completion and timeout cancellation
 */
export class TradeTimeoutTask extends BaseTask<TradeTimeoutContext, boolean> {
  protected override readonly logger = new Logger(TradeTimeoutTask.name);
  private static readonly POST_ACCEPT_GRACE_MS = 10_000;

  private readonly timeoutSeconds: number;
  private readonly tradeService: Pick<
    TradeService,
    "cancelTradeForAbandonedLeg"
  >;
  private readonly gameSessionManager: Pick<
    GameSessionManagerService,
    "cancelTrade" | "clearBotTrade" | "getBotState"
  >;
  private readonly prisma: PrismaService;

  constructor(
    botTradeId: BotTrade["id"],
    userId: Trade["userId"],
    botId: BotTrade["botId"],
    timeoutSeconds: number,
    tradeService: Pick<TradeService, "cancelTradeForAbandonedLeg">,
    gameSessionManager: Pick<
      GameSessionManagerService,
      "cancelTrade" | "clearBotTrade" | "getBotState"
    >,
    prisma: PrismaService,
  ) {
    const context: TradeTimeoutContext = {
      taskId: `trade-timeout-${botTradeId}`,
      createdAt: new Date(),
      status: TaskStatus.PENDING,
      botTradeId,
      userId,
      botId,
    };

    super(context);
    this.timeoutSeconds = timeoutSeconds;
    this.tradeService = tradeService;
    this.gameSessionManager = gameSessionManager;
    this.prisma = prisma;
  }

  protected async executeTask(): Promise<TaskResult<boolean>> {
    const { botTradeId, userId } = this.context;

    try {
      this.logger.log(
        `Starting trade timeout monitoring for bot trade ${botTradeId} (${this.timeoutSeconds}s)`,
      );

      // Wait for the timeout period
      await this.waitForTimeout();

      // Check for cancellation after timeout (trade might have completed)
      this.checkCancellation();

      await this.waitForPostAcceptGrace();

      // Attempt to cancel the trade with race condition protection
      const cancelResult = await this.attemptTradeCancellation(
        botTradeId,
        userId,
        this.context.botId,
      );

      if (cancelResult.cancelled) {
        await this.cancelInGameIfCurrent(botTradeId);
      } else {
        this.logger.log(
          `Bot trade ${botTradeId} was not cancelled: ${cancelResult.reason}`,
        );
      }

      // Always clear in-memory state — the timeout has expired regardless of
      // whether we or someone else terminated the DB trade. Guarded by
      // expectedTradeId so a newer trade that started since is never touched.
      this.gameSessionManager.clearBotTrade(this.context.botId, botTradeId);
      return this.createSuccessResult(cancelResult.cancelled);
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unknown error during trade timeout";
      if (errorMessage.includes("cancelled")) {
        this.logger.log(
          `Trade timeout task for bot trade ${botTradeId} was cancelled`,
        );
        return this.createSuccessResult(false);
      }

      this.logger.error(
        `Trade timeout task failed for bot trade ${botTradeId}:`,
        errorMessage,
      );
      return this.createFailureResult(errorMessage);
    }
  }

  private async waitForPostAcceptGrace(): Promise<void> {
    const currentTrade = this.gameSessionManager.getBotState(
      this.context.botId,
    )?.currentTrade;

    if (
      !currentTrade ||
      currentTrade.tradeId !== this.context.botTradeId ||
      !currentTrade.acceptRequestedAt
    )
      return;

    const remainingMs =
      currentTrade.acceptRequestedAt +
      TradeTimeoutTask.POST_ACCEPT_GRACE_MS -
      Date.now();

    if (remainingMs <= 0) return;

    this.logger.log(
      `Applying post-accept grace (${remainingMs}ms) for bot trade ${this.context.botTradeId}`,
    );

    const checkIntervalMs = 1000;
    const deadline = Date.now() + remainingMs;

    while (Date.now() < deadline) {
      this.checkCancellation();

      const waitMs = Math.min(checkIntervalMs, deadline - Date.now());
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  }

  private async waitForTimeout(): Promise<void> {
    const startTime = Date.now();
    const timeoutMs = this.timeoutSeconds * 1000;
    const checkInterval = 5000;

    while (Date.now() - startTime < timeoutMs) {
      this.checkCancellation();

      const remainingTime = timeoutMs - (Date.now() - startTime);
      const waitTime = Math.min(checkInterval, remainingTime);

      if (waitTime > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitTime));
      }
    }
  }

  // cancelTrade is bot-scoped — only fire it when the bot's open window is still this leg, else we'd
  // decline another user's live trade on this shared bot.
  private async cancelInGameIfCurrent(
    botTradeId: BotTrade["id"],
  ): Promise<void> {
    const openTradeId = this.gameSessionManager.getBotState(this.context.botId)
      ?.currentTrade?.tradeId;

    if (openTradeId !== botTradeId) {
      this.logger.log(
        `Bot trade ${botTradeId} timed out, cancelled in database; skipped in-game cancel (bot's open trade is ${openTradeId ?? "none"})`,
      );
      return;
    }

    try {
      await this.gameSessionManager.cancelTrade(this.context.botId);
      this.logger.log(
        `Bot trade ${botTradeId} timed out, cancelled in database and game session`,
      );
    } catch (error) {
      this.logger.warn(
        `Failed to cancel bot trade ${botTradeId} in game session:`,
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  }

  private async attemptTradeCancellation(
    botTradeId: BotTrade["id"],
    userId: Trade["userId"],
    botId: BotTrade["botId"],
  ): Promise<{ cancelled: boolean; reason: string }> {
    try {
      const current = await this.prisma.botTrade.findFirst({
        where: { id: botTradeId, botId },
        include: { trade: { select: { userId: true } } },
      });

      if (!current) return { cancelled: false, reason: "Bot trade not found" };
      if (current.trade.userId !== userId)
        return { cancelled: false, reason: "Trade user mismatch" };
      if (current.status !== BotTradeStatus.IN_PROGRESS)
        return {
          cancelled: false,
          reason: `Bot trade already ${current.status.toLowerCase()}`,
        };

      const cancelled = await this.tradeService.cancelTradeForAbandonedLeg(
        botTradeId,
        TradeCancelReason.BOT_TIMEOUT,
      );
      if (!cancelled)
        return {
          cancelled: false,
          reason: "Trade already completed or cancelled",
        };
      return { cancelled: true, reason: "Trade timed out" };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown database error";
      this.logger.error(
        `Database error during trade cancellation for bot trade ${botTradeId}:`,
        errorMessage,
      );

      sendDiscordNotification(
        [
          `**CRITICAL: Trade Timeout Cancellation Failed**`,
          `- **Bot ID:** ${botId}`,
          `- **Bot Trade ID:** ${botTradeId}`,
          `- **User ID:** ${userId}`,
          `- **Error:** ${errorMessage}`,
        ].join("\n"),
        TRADE_INTEGRITY_WEBHOOK,
      );

      return {
        cancelled: false,
        reason: `Database error: ${errorMessage}`,
      };
    }
  }

  static createForTrade(
    botTradeId: BotTrade["id"],
    userId: Trade["userId"],
    botId: BotTrade["botId"],
    timeoutSeconds: number,
    tradeService: Pick<TradeService, "cancelTradeForAbandonedLeg">,
    gameSessionManager: Pick<
      GameSessionManagerService,
      "cancelTrade" | "clearBotTrade" | "getBotState"
    >,
    prisma: PrismaService,
  ): TradeTimeoutTask {
    return new TradeTimeoutTask(
      botTradeId,
      userId,
      botId,
      timeoutSeconds,
      tradeService,
      gameSessionManager,
      prisma,
    );
  }
}
