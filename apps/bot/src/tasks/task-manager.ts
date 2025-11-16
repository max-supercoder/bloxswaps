import { TaskStatus } from "../types/task.types.js";
import { BaseTask } from "./base-task.js";

/**
 * Task Manager - Manages concurrent tasks and handles cleanup
 * Provides centralized task execution and cancellation management
 */
export class TaskManager {
  private static instance: TaskManager | null = null;
  private tasks = new Map<string, BaseTask>();
  private cleanupInterval: NodeJS.Timeout | null = null;

  private constructor() {
    this.startCleanupInterval();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): TaskManager {
    if (!TaskManager.instance) {
      TaskManager.instance = new TaskManager();
    }
    return TaskManager.instance;
  }

  /**
   * Register and execute a task
   */
  async executeTask<T>(task: BaseTask<any, T>): Promise<T | null> {
    const taskId = task.getTaskId();

    // Check if task already exists
    if (this.tasks.has(taskId)) {
      console.warn(`Task ${taskId} already exists, cancelling existing task`);
      this.cancelTask(taskId);
    }

    this.tasks.set(taskId, task);

    try {
      const result = await task.execute();

      if (result.success) {
        return result.data || null;
      } else {
        console.error(`Task ${taskId} failed: ${result.error}`);
        return null;
      }
    } catch (error) {
      console.error(`Task ${taskId} execution error:`, error);
      return null;
    }
  }

  /**
   * Cancel a specific task by ID
   */
  cancelTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task) {
      return false;
    }

    const cancelled = task.cancel();
    if (cancelled) {
      console.log(`Task ${taskId} cancelled successfully`);
    }

    return cancelled;
  }

  /**
   * Cancel all tasks matching a pattern or condition
   */
  cancelTasksMatching(predicate: (taskId: string, task: BaseTask) => boolean): number {
    let cancelledCount = 0;

    for (const [taskId, task] of this.tasks.entries()) {
      if (predicate(taskId, task)) {
        if (this.cancelTask(taskId)) {
          cancelledCount++;
        }
      }
    }

    return cancelledCount;
  }

  /**
   * Get task status by ID
   */
  getTaskStatus(taskId: string): TaskStatus | null {
    const task = this.tasks.get(taskId);
    return task ? task.getStatus() : null;
  }

  /**
   * Check if a task exists and is not in terminal state
   */
  isTaskActive(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    return task ? !task.isTerminal() : false;
  }

  /**
   * Get all active (non-terminal) tasks
   */
  getActiveTasks(): Array<{ taskId: string; status: TaskStatus }> {
    const activeTasks: Array<{ taskId: string; status: TaskStatus }> = [];

    for (const [taskId, task] of this.tasks.entries()) {
      if (!task.isTerminal()) {
        activeTasks.push({
          taskId,
          status: task.getStatus(),
        });
      }
    }

    return activeTasks;
  }

  /**
   * Start periodic cleanup of completed/failed/cancelled tasks
   */
  private startCleanupInterval(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanupTerminalTasks();
    }, 60000); // Cleanup every minute
  }

  /**
   * Remove completed, failed, or cancelled tasks from memory
   */
  private cleanupTerminalTasks(): void {
    const tasksToRemove: string[] = [];

    for (const [taskId, task] of this.tasks.entries()) {
      if (task.isTerminal()) {
        tasksToRemove.push(taskId);
      }
    }

    tasksToRemove.forEach((taskId) => {
      this.tasks.delete(taskId);
    });

    if (tasksToRemove.length > 0) {
      console.log(`Cleaned up ${tasksToRemove.length} terminal tasks`);
    }
  }

  /**
   * Shutdown the task manager and cleanup resources
   */
  shutdown(): void {
    // Cancel all active tasks
    const activeTasks = this.getActiveTasks();
    activeTasks.forEach(({ taskId }) => {
      this.cancelTask(taskId);
    });

    // Clear cleanup interval
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    // Clear all tasks
    this.tasks.clear();

    console.log("Task manager shutdown completed");
  }
}

export const taskManager = TaskManager.getInstance();
