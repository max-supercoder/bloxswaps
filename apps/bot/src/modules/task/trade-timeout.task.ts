import {
  BotTradeStatus,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import { Logger } from "@nestjs/common";
import {
  type TaskResult,
  TaskStatus,
  type TradeTimeoutContext,
} from "../../common/types/task.types";
import { sendDiscordNotification } from "../../common/utils/discord-notification";
import { TRADE_INTEGRITY_WEBHOOK } from "../../constants/webhook.constants";
import type { PrismaService } from "../prisma/prisma.service";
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

  private readonly timeoutSeconds: number;
  private readonly tradeService: Pick<TradeService, "updateTradeStatus">;
  private readonly gameSessionManager: Pick<
    GameSessionManagerService,
    "cancelTrade"
  >;
  private readonly prisma: PrismaService;

  constructor(
    botTradeId: number,
    userId: string,
    botId: string,
    timeoutSeconds: number,
    tradeService: Pick<TradeService, "updateTradeStatus">,
    gameSessionManager: Pick<GameSessionManagerService, "cancelTrade">,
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

      // Attempt to cancel the trade with race condition protection
      const cancelResult = await this.attemptTradeCancellation(
        botTradeId,
        userId,
        this.context.botId,
      );

      if (cancelResult.cancelled) {
        // Also cancel the trade in the game session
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
        return this.createSuccessResult(true);
      } else {
        this.logger.log(
          `Bot trade ${botTradeId} was not cancelled: ${cancelResult.reason}`,
        );
        return this.createSuccessResult(false);
      }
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

  private async attemptTradeCancellation(
    botTradeId: number,
    userId: string,
    botId: string,
  ): Promise<{
    cancelled: boolean;
    reason: string;
    parentStatus?: TradeStatus;
  }> {
    try {
      const outcome = await this.prisma.$transaction(async (tx) => {
        const current = await tx.botTrade.findFirst({
          where: { id: botTradeId, botId },
          include: { trade: { select: { userId: true } } },
        });

        if (!current)
          return { cancelled: false, reason: "Bot trade not found" };
        if (current.trade.userId !== userId)
          return { cancelled: false, reason: "Trade user mismatch" };
        if (current.status !== BotTradeStatus.IN_PROGRESS)
          return {
            cancelled: false,
            reason: `Bot trade already ${current.status.toLowerCase()}`,
          };

        const { tradeId } = current;

        await tx.botTrade.updateMany({
          where: { id: botTradeId, status: BotTradeStatus.IN_PROGRESS },
          data: { status: BotTradeStatus.CANCELLED },
        });

        await tx.botTrade.updateMany({
          where: {
            tradeId,
            status: BotTradeStatus.IN_PROGRESS,
            id: { not: botTradeId },
          },
          data: { status: BotTradeStatus.CANCELLED },
        });

        const completedCount = await tx.botTrade.count({
          where: { tradeId, status: BotTradeStatus.COMPLETED },
        });

        const parentStatus =
          completedCount > 0
            ? TradeStatus.PARTIALLY_COMPLETED
            : TradeStatus.CANCELLED;

        return {
          cancelled: true,
          reason: "Trade chain cancelled due to timeout",
          parentStatus,
        };
      });

      if (outcome.cancelled && outcome.parentStatus) {
        const current = await this.prisma.botTrade.findFirst({
          where: { id: botTradeId, botId },
          include: { trade: { select: { id: true, userId: true } } },
        });

        if (!current)
          return { cancelled: false, reason: "Bot trade not found" };
        if (current.trade.userId !== userId)
          return { cancelled: false, reason: "Trade user mismatch" };

        if (current.status === BotTradeStatus.CANCELLED) {
          await this.tradeService.updateTradeStatus({
            id: current.trade.id,
            status: outcome.parentStatus,
            cancelReason: TradeCancelReason.BOT_TIMEOUT,
          });
          return { cancelled: true, reason: "Trade timed out" };
        }
      }

      return { cancelled: outcome.cancelled, reason: outcome.reason };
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
    botTradeId: number,
    userId: string,
    botId: string,
    timeoutSeconds: number,
    tradeService: Pick<TradeService, "updateTradeStatus">,
    gameSessionManager: Pick<GameSessionManagerService, "cancelTrade">,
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
