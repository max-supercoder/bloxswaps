import { Logger } from "@nestjs/common";

const logger = new Logger("Resolvable");

/**
 * Resolvable class for handling async operations
 * Provides timeout, error handling, and response tracking
 */
export class Resolvable<T = unknown> {
  private promise: Promise<T>;
  private resolvePromise!: (value: T) => void;
  private rejectPromise!: (reason: unknown) => void;
  private timeoutId?: NodeJS.Timeout;
  private _isResolved = false;
  private messageId?: string; // For debugging

  constructor(timeoutMs = 10000, messageId?: string) {
    // Reduced default timeout from 30s to 10s
    this.messageId = messageId;
    this.promise = new Promise<T>((resolve, reject) => {
      this.resolvePromise = resolve;
      this.rejectPromise = reject;
    });

    // Set timeout
    if (timeoutMs > 0) {
      this.timeoutId = setTimeout(() => {
        logger.error(
          `TIMEOUT for messageId: ${this.messageId} after ${timeoutMs}ms`,
        );
        this.reject(new Error(`Operation timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    }
  }

  /**
   * Resolve the promise with a value
   */
  resolve(value: T): void {
    if (this._isResolved) {
      if (process.env.NODE_ENV === "development") {
        logger.warn(
          `Attempted to resolve already resolved promise for messageId: ${this.messageId}`,
        );
      }
      return;
    }

    this._isResolved = true;
    this.clearTimeout();
    this.resolvePromise(value);
  }

  /**
   * Reject the promise with an error
   */
  reject(reason: unknown): void {
    if (this._isResolved) {
      if (process.env.NODE_ENV === "development") {
        logger.warn(
          `Attempted to reject already resolved promise for messageId: ${this.messageId}`,
        );
      }
      return;
    }

    this._isResolved = true;
    this.clearTimeout();
    this.rejectPromise(reason);
  }

  /**
   * Get the underlying promise
   */
  getPromise(): Promise<T> {
    return this.promise;
  }

  /**
   * Check if the resolvable has been resolved
   */
  isResolved(): boolean {
    return this._isResolved;
  }

  /**
   * Clear the timeout
   */
  private clearTimeout(): void {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = undefined;
    }
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    this.clearTimeout();
  }
}
