import { BotTradeStatus, prisma, TradeStatus } from "@bloxswaps/database";
import { tradeService } from "../communication/services/trade.js";
import { gameSessionManager } from "../communication/websocket/game-session-manager.js";
import { TRADE_TIMEOUT } from "../constants/bot.constants.js";
import { TaskResult, TaskStatus, TradeTimeoutContext } from "../types/task.types.js";
import { BaseTask } from "./base-task.js";

/**
 * Trade Timeout Task
 * Handles cancelling trades that exceed the timeout period
 * Includes race condition prevention between completion and timeout cancellation
 */
export class TradeTimeoutTask extends BaseTask<TradeTimeoutContext, boolean> {
  constructor(botTradeId: number, userId: string, botId: string) {
    const context: TradeTimeoutContext = {
      taskId: `trade-timeout-${botTradeId}`,
      createdAt: new Date(),
      status: TaskStatus.PENDING,
      botTradeId,
      userId,
      botId,
    };

    super(context);
  }

  protected async executeTask(): Promise<TaskResult<boolean>> {
    const { botTradeId, userId } = this.context;

    try {
      console.log(`Starting trade timeout monitoring for bot trade ${botTradeId}`);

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
          await gameSessionManager.cancelTrade(this.context.botId);
          console.log(`Bot trade ${botTradeId} timed out, cancelled in database and game session`);
        } catch (error) {
          console.warn(
            `Failed to cancel bot trade ${botTradeId} in game session:`,
            error instanceof Error ? error.message : "Unknown error",
          );
          // Still consider the timeout task successful since database was updated
        }
        return this.createSuccessResult(true);
      } else {
        console.log(`Bot trade ${botTradeId} was not cancelled: ${cancelResult.reason}`);
        return this.createSuccessResult(false);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error during trade timeout";
      // If this was a cancellation, it means the trade completed before timeout
      if (errorMessage.includes("cancelled")) {
        console.log(`Trade timeout task for bot trade ${botTradeId} was cancelled`);
        return this.createSuccessResult(false);
      }

      console.error(`Trade timeout task failed for bot trade ${botTradeId}:`, errorMessage);
      return this.createFailureResult(errorMessage);
    }
  }

  /**
   * Wait for the timeout period with periodic cancellation checks
   */
  private async waitForTimeout(): Promise<void> {
    const startTime = Date.now();
    const timeoutMs = TRADE_TIMEOUT * 1000;
    const checkInterval = 5000; // Check every 5 seconds

    while (Date.now() - startTime < timeoutMs) {
      // Check if task was cancelled (trade completed)
      this.checkCancellation();

      // Wait for the next check interval or remaining time
      const remainingTime = timeoutMs - (Date.now() - startTime);
      const waitTime = Math.min(checkInterval, remainingTime);

      if (waitTime > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitTime));
      }
    }
  }

  /**
   * Attempt to cancel the trade with atomic database operation to prevent race conditions
   */
  private async attemptTradeCancellation(
    botTradeId: number,
    userId: string,
    botId: string,
  ): Promise<{ cancelled: boolean; reason: string }> {
    try {
      // Use atomic transaction to set this botTrade to TIMED_OUT and cancel the rest
      const outcome = await prisma.$transaction(async (tx) => {
        const current = await tx.botTrade.findFirst({
          where: { id: botTradeId, botId },
          include: { trade: { select: { userId: true } } },
        });

        if (!current) return { cancelled: false, reason: "Bot trade not found" };
        if (current.trade.userId !== userId)
          return { cancelled: false, reason: "Trade user mismatch" };
        if (current.status !== BotTradeStatus.IN_PROGRESS)
          return { cancelled: false, reason: `Bot trade already ${current.status.toLowerCase()}` };

        // Mark this one as timed out if still in progress
        await tx.botTrade.updateMany({
          where: { id: current.id, status: BotTradeStatus.IN_PROGRESS },
          data: { status: BotTradeStatus.TIMED_OUT },
        });

        // Cancel remaining pending bot trades in the chain
        await tx.botTrade.updateMany({
          where: {
            tradeId: current.tradeId,
            status: BotTradeStatus.IN_PROGRESS,
            id: { not: current.id },
          },
          data: { status: BotTradeStatus.CANCELLED },
        });

        // Determine parent status
        const completedCount = await tx.botTrade.count({
          where: { tradeId: current.tradeId, status: BotTradeStatus.COMPLETED },
        });

        const parentStatus =
          completedCount > 0 ? TradeStatus.PARTIALLY_COMPLETED : TradeStatus.TIMED_OUT;

        return { cancelled: true, reason: "Trade chain cancelled due to timeout", parentStatus };
      });

      if (outcome.cancelled && outcome.parentStatus) {
        const current = await prisma.botTrade.findFirst({
          where: { id: botTradeId, botId },
          include: { trade: { select: { id: true, userId: true } } },
        });

        if (!current) return { cancelled: false, reason: "Bot trade not found" };

        if (current.trade.userId !== userId)
          return { cancelled: false, reason: "Trade user mismatch" };

        if (current.status === BotTradeStatus.TIMED_OUT) {
          // Update parent trade status (recalc quantities handled inside updateTradeStatus)
          await tradeService.updateTradeStatus({
            id: current.trade.id,
            status: outcome.parentStatus,
          });
          return { cancelled: true, reason: "Trade timed out" };
        }
      }

      return { cancelled: outcome.cancelled, reason: outcome.reason };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown database error";
      console.error(
        `Database error during trade cancellation for bot trade ${botTradeId}:`,
        errorMessage,
      );

      return {
        cancelled: false,
        reason: `Database error: ${errorMessage}`,
      };
    }
  }

  /**
   * Create a trade timeout task for a specific trade
   */
  static createForTrade(botTradeId: number, userId: string, botId: string): TradeTimeoutTask {
    return new TradeTimeoutTask(botTradeId, userId, botId);
  }
}
