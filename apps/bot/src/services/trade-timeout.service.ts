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
   * Get timeout status for a trade
   */
  getTimeoutStatus(botTradeId: number): string | null {
    const taskId = `trade-timeout-${botTradeId}`;
    const status = this.taskManager.getTaskStatus(taskId);
    return status || null;
  }

  /**
   * Check if timeout monitoring is active for a trade
   */
  isTimeoutActive(botTradeId: number): boolean {
    const taskId = `trade-timeout-${botTradeId}`;
    return this.taskManager.isTaskActive(taskId);
  }

  /**
   * Cancel all timeout tasks for a specific user (e.g., when user logs out)
   */
  cancelUserTimeouts(userId: string): number {
    return this.taskManager.cancelTasksMatching((taskId) => {
      // Check if this is a trade timeout task
      if (!taskId.startsWith("trade-timeout-")) {
        return false;
      }

      // We don't have direct access to userId from taskId,
      // so this would require more sophisticated tracking
      // For now, we'll leave this as a placeholder
      return false;
    });
  }

  /**
   * Get all active timeout tasks
   */
  getActiveTimeouts(): Array<{ botTradeId: number; status: string }> {
    const activeTasks = this.taskManager.getActiveTasks();

    return activeTasks
      .filter((task) => task.taskId.startsWith("trade-timeout-"))
      .map((task) => ({
        botTradeId: Number(task.taskId.replace("trade-timeout-", "")),
        status: task.status,
      }));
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
