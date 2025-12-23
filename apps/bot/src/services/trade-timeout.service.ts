import { TaskManager, TradeTimeoutTask } from "../tasks/index.js";

/**
 * Trade Timeout Service
 * Manages trade timeout tasks and handles race conditions between completion and cancellation
 */
export class TradeTimeoutService {
  private static instance: TradeTimeoutService | null = null;
  private taskManager: TaskManager;

  private constructor() {
    this.taskManager = TaskManager.getInstance();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): TradeTimeoutService {
    if (!TradeTimeoutService.instance) {
      TradeTimeoutService.instance = new TradeTimeoutService();
    }
    return TradeTimeoutService.instance;
  }

  /**
   * Start timeout monitoring for a trade
   */
  async startTradeTimeout(botTradeId: number, userId: string, botId: string): Promise<void> {
    try {
      console.log(`Starting timeout monitoring for bot trade ${botTradeId}`);

      const timeoutTask = TradeTimeoutTask.createForTrade(botTradeId, userId, botId);

      // Execute the timeout task in the background (don't await)
      this.taskManager.executeTask(timeoutTask).catch((error) => {
        console.error(`Trade timeout task execution error for bot trade ${botTradeId}:`, error);
      });

      console.log(`Trade timeout task created for bot trade ${botTradeId}`);
    } catch (error) {
      console.error(`Error starting trade timeout for bot trade ${botTradeId}:`, error);
    }
  }

  /**
   * Cancel timeout monitoring for a trade (called when trade completes)
   * This prevents race conditions between completion and timeout cancellation
   */
  cancelTradeTimeout(botTradeId: number): boolean {
    const taskId = `trade-timeout-${botTradeId}`;
    const cancelled = this.taskManager.cancelTask(taskId);

    if (cancelled) {
      console.log(`Trade timeout cancelled for completed trade ${botTradeId}`);
    } else {
      // Task might not exist or might have already completed/failed
      console.log(`Trade timeout task for ${botTradeId} was not found or already completed`);
    }

    return cancelled;
  }

  /**
   * Cleanup method for graceful shutdown
   */
  shutdown(): void {
    // Cancel all active timeout tasks
    const cancelled = this.taskManager.cancelTasksMatching((taskId) =>
      taskId.startsWith("trade-timeout-"),
    );

    console.log(`Trade timeout service shutdown: cancelled ${cancelled} timeout tasks`);
  }
}

export const tradeTimeoutService = TradeTimeoutService.getInstance();
