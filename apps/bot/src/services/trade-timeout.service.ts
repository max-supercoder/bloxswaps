import { TaskManager, TradeTimeoutTask } from '../tasks/index.js';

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
  async startTradeTimeout(tradeId: string, userId: string, botId: string): Promise<void> {
    try {
      console.log(`Starting timeout monitoring for trade ${tradeId}`);

      const timeoutTask = TradeTimeoutTask.createForTrade(tradeId, userId, botId);
      
      // Execute the timeout task in the background (don't await)
      this.taskManager.executeTask(timeoutTask).catch((error) => {
        console.error(`Trade timeout task execution error for ${tradeId}:`, error);
      });

      console.log(`Trade timeout task created for trade ${tradeId}`);
    } catch (error) {
      console.error(`Error starting trade timeout for ${tradeId}:`, error);
    }
  }

  /**
   * Cancel timeout monitoring for a trade (called when trade completes)
   * This prevents race conditions between completion and timeout cancellation
   */
  cancelTradeTimeout(tradeId: string): boolean {
    const taskId = `trade-timeout-${tradeId}`;
    const cancelled = this.taskManager.cancelTask(taskId);
    
    if (cancelled) {
      console.log(`Trade timeout cancelled for completed trade ${tradeId}`);
    } else {
      // Task might not exist or might have already completed/failed
      console.log(`Trade timeout task for ${tradeId} was not found or already completed`);
    }
    
    return cancelled;
  }

  /**
   * Get timeout status for a trade
   */
  getTimeoutStatus(tradeId: string): string | null {
    const taskId = `trade-timeout-${tradeId}`;
    const status = this.taskManager.getTaskStatus(taskId);
    return status || null;
  }

  /**
   * Check if timeout monitoring is active for a trade
   */
  isTimeoutActive(tradeId: string): boolean {
    const taskId = `trade-timeout-${tradeId}`;
    return this.taskManager.isTaskActive(taskId);
  }

  /**
   * Cancel all timeout tasks for a specific user (e.g., when user logs out)
   */
  cancelUserTimeouts(userId: string): number {
    return this.taskManager.cancelTasksMatching((taskId) => {
      // Check if this is a trade timeout task
      if (!taskId.startsWith('trade-timeout-')) {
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
  getActiveTimeouts(): Array<{ tradeId: string; status: string }> {
    const activeTasks = this.taskManager.getActiveTasks();
    
    return activeTasks
      .filter(task => task.taskId.startsWith('trade-timeout-'))
      .map(task => ({
        tradeId: task.taskId.replace('trade-timeout-', ''),
        status: task.status
      }));
  }

  /**
   * Cleanup method for graceful shutdown
   */
  shutdown(): void {
    // Cancel all active timeout tasks
    const cancelled = this.taskManager.cancelTasksMatching((taskId) => 
      taskId.startsWith('trade-timeout-')
    );
    
    console.log(`Trade timeout service shutdown: cancelled ${cancelled} timeout tasks`);
  }
}