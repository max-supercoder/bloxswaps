import { Logger } from "@nestjs/common";
import {
  type TaskContext,
  type TaskResult,
  TaskStatus,
} from "../../common/types/task.types";

/**
 * Abstract base class for all tasks
 * Provides common functionality for task execution, cancellation, and status management
 */
export abstract class BaseTask<
  TContext extends TaskContext = TaskContext,
  TResult = unknown,
> {
  protected context: TContext;
  protected readonly logger = new Logger(this.constructor.name);
  private isExecuting = false;
  private isCancelled = false;
  private completionPromise: Promise<TaskResult<TResult>> | null = null;

  constructor(context: TContext) {
    this.context = context;
  }

  /**
   * Abstract method that subclasses must implement
   * Contains the actual task logic
   */
  protected abstract executeTask(): Promise<TaskResult<TResult>>;

  /**
   * Execute the task with race condition protection
   * Ensures only one execution per task instance
   */
  async execute(): Promise<TaskResult<TResult>> {
    // Prevent multiple executions
    if (this.isExecuting) {
      return (
        this.completionPromise ||
        this.createFailureResult("Task is already executing")
      );
    }

    // Check if task was cancelled before execution
    if (this.isCancelled) {
      return this.createFailureResult("Task was cancelled before execution");
    }

    this.isExecuting = true;
    this.context.status = TaskStatus.IN_PROGRESS;

    try {
      // Create completion promise to handle race conditions
      this.completionPromise = this.executeWithCancellationCheck();
      const result = await this.completionPromise;

      // Update context status based on result
      this.context.status = result.success
        ? TaskStatus.COMPLETED
        : TaskStatus.FAILED;

      return result;
    } catch (error) {
      this.context.status = TaskStatus.FAILED;
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error occurred";
      return this.createFailureResult(errorMessage);
    } finally {
      this.isExecuting = false;
    }
  }

  /**
   * Cancel the task
   * Returns true if cancellation was successful, false if task already completed/failed
   */
  cancel(): boolean {
    if (
      this.context.status === TaskStatus.COMPLETED ||
      this.context.status === TaskStatus.FAILED
    ) {
      return false; // Cannot cancel completed tasks
    }

    this.isCancelled = true;
    this.context.status = TaskStatus.CANCELLED;
    return true;
  }

  /**
   * Check if task is cancelled and handle cancellation during execution
   */
  private async executeWithCancellationCheck(): Promise<TaskResult<TResult>> {
    // Double-check cancellation before starting actual work
    if (this.isCancelled) {
      return this.createFailureResult("Task was cancelled during execution");
    }

    return await this.executeTask();
  }

  /**
   * Utility method to check if task was cancelled during execution
   * Subclasses should call this periodically during long-running operations
   */
  protected checkCancellation(): void {
    if (this.isCancelled) {
      throw new Error("Task was cancelled");
    }
  }

  /**
   * Get current task status
   */
  getStatus(): TaskStatus {
    return this.context.status;
  }

  /**
   * Get task ID
   */
  getTaskId(): string {
    return this.context.taskId;
  }

  /**
   * Check if task is in a terminal state (completed, failed, or cancelled)
   */
  isTerminal(): boolean {
    return [
      TaskStatus.COMPLETED,
      TaskStatus.FAILED,
      TaskStatus.CANCELLED,
    ].includes(this.context.status);
  }

  /**
   * Helper method to create failure results
   */
  protected createFailureResult(error: string): TaskResult<TResult> {
    return {
      success: false,
      error,
    };
  }

  /**
   * Helper method to create success results
   */
  protected createSuccessResult(data?: TResult): TaskResult<TResult> {
    return {
      success: true,
      data,
    };
  }
}
