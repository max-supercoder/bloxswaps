import { prisma } from '@bloxswaps/database';
import { gameSessionManager } from '../communication/websocket/game-session-manager.js';
import { TRADE_TIMEOUT } from '../constants/bot.constants.js';
import { TaskResult, TaskStatus, TradeTimeoutContext } from '../types/task.types.js';
import { BaseTask } from './base-task.js';

/**
 * Trade Timeout Task
 * Handles cancelling trades that exceed the timeout period
 * Includes race condition prevention between completion and timeout cancellation
 */
export class TradeTimeoutTask extends BaseTask<TradeTimeoutContext, boolean> {
  constructor(tradeId: string, userId: string, botId: string) {
    const context: TradeTimeoutContext = {
      taskId: `trade-timeout-${tradeId}`,
      createdAt: new Date(),
      status: TaskStatus.PENDING,
      tradeId,
      userId,
      botId,
    };

    super(context);
  }

  protected async executeTask(): Promise<TaskResult<boolean>> {
    const { tradeId, userId } = this.context;

    try {
      console.log(`Starting trade timeout monitoring for trade ${tradeId}`);

      // Wait for the timeout period
      await this.waitForTimeout();

      // Check for cancellation after timeout (trade might have completed)
      this.checkCancellation();

      // Attempt to cancel the trade with race condition protection
      const cancelResult = await this.attemptTradeCancellation(tradeId, userId);

      if (cancelResult.cancelled) {
        // Also cancel the trade in the game session
        try {
          await gameSessionManager.cancelTrade(this.context.botId);
          console.log(`Trade ${tradeId} timed out, cancelled in database and game session`);
        } catch (error) {
          console.warn(`Failed to cancel trade ${tradeId} in game session:`, error instanceof Error ? error.message : 'Unknown error');
          // Still consider the timeout task successful since database was updated
        }
        return this.createSuccessResult(true);
      } else {
        console.log(`Trade ${tradeId} was not cancelled: ${cancelResult.reason}`);
        return this.createSuccessResult(false);
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error during trade timeout';
      
      // If this was a cancellation, it means the trade completed before timeout
      if (errorMessage.includes('cancelled')) {
        console.log(`Trade timeout task for ${tradeId} was cancelled (trade likely completed)`);
        return this.createSuccessResult(false);
      }

      console.error(`Trade timeout task failed for trade ${tradeId}:`, errorMessage);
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
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }

  /**
   * Attempt to cancel the trade with atomic database operation to prevent race conditions
   */
  private async attemptTradeCancellation(tradeId: string, userId: string): Promise<{ cancelled: boolean; reason: string }> {
    try {
      // Use atomic transaction to check status and cancel if still IN_PROGRESS
      const result = await prisma.$transaction(async (tx) => {
        // First, check the current trade status
        const trade = await tx.trade.findUnique({
          where: { id: tradeId },
          select: { status: true, userId: true }
        });

        if (!trade) {
          return { cancelled: false, reason: 'Trade not found' };
        }

        if (trade.userId !== userId) {
          return { cancelled: false, reason: 'Trade user mismatch' };
        }

        if (trade.status !== 'IN_PROGRESS') {
          return { cancelled: false, reason: `Trade already ${trade.status.toLowerCase()}` };
        }

        // Trade is still IN_PROGRESS, attempt to cancel it
        const updatedTrade = await tx.trade.update({
          where: { 
            id: tradeId,
            status: 'IN_PROGRESS' // Double-check status in where clause
          },
          data: { 
            status: 'CANCELLED',
            reason: 'Trade timed out'
          },
          include: { items: true }
        });

        return { cancelled: true, reason: 'Trade cancelled due to timeout', trade: updatedTrade };
      });

      // If trade was successfully cancelled, handle inventory cleanup
      if (result.cancelled && 'trade' in result) {
        try {
          // Handle trade cancellation cleanup
          // In a real implementation, this would call the API to handle inventory restoration
          console.log(`Trade ${tradeId} cancelled - cleanup should be handled by API`);
        } catch (error) {
          console.error(`Error handling trade cancellation cleanup for ${tradeId}:`, error);
          // Don't fail the timeout task if cleanup fails
        }
      }

      return {
        cancelled: result.cancelled,
        reason: result.reason
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown database error';
      console.error(`Database error during trade cancellation for ${tradeId}:`, errorMessage);
      
      return {
        cancelled: false,
        reason: `Database error: ${errorMessage}`
      };
    }
  }

  /**
   * Create a trade timeout task for a specific trade
   */
  static createForTrade(tradeId: string, userId: string, botId: string): TradeTimeoutTask {
    return new TradeTimeoutTask(tradeId, userId, botId);
  }
}