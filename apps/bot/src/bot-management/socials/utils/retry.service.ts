/**
 * Retry Service
 * Provides robust retry logic with exponential backoff and network error detection
 */

import {
  SOCIALS_CONFIG,
  RETRIABLE_ERROR_CODES,
  RETRIABLE_ERROR_MESSAGES,
} from "../constants/index.js";

/**
 * Service for handling operation retries with exponential backoff
 */
export class RetryService {
  /**
   * Execute an operation with exponential backoff retry logic
   * @param operation The async operation to retry
   * @param maxRetries Maximum number of retries
   * @param initialDelay Initial delay in milliseconds
   * @param isRetriable Function to determine if an error should trigger a retry
   * @returns Result of the operation
   */
  static async withBackoff<T>(
    operation: () => Promise<T>,
    maxRetries = SOCIALS_CONFIG.retry.maxAttempts,
    initialDelay = SOCIALS_CONFIG.retry.initialDelay,
    isRetriable: (error: any) => boolean = () => true,
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (!isRetriable(error) || attempt === maxRetries - 1) {
          throw lastError;
        }

        const delay = Math.min(initialDelay * Math.pow(2, attempt), SOCIALS_CONFIG.retry.maxDelay);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw lastError;
  }

  /**
   * Execute an operation with a timeout
   * @param operation The async operation to execute
   * @param timeoutMs Timeout in milliseconds
   * @returns Result of the operation
   */
  static async withTimeout<T>(operation: () => Promise<T>, timeoutMs: number): Promise<T> {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Operation timeout")), timeoutMs);
    });

    return Promise.race([operation(), timeoutPromise]);
  }

  /**
   * Check if an error is a network error that should be retried
   * @param error Error object to check
   * @returns boolean indicating if error is retriable
   */
  static isNetworkError(error: any): boolean {
    if (!error) return false;

    const errorMessage = error.message || "";
    const errorCode = error.code || "";

    const isRetriableCode = RETRIABLE_ERROR_CODES.includes(errorCode as any);
    const isRetriableMessage = RETRIABLE_ERROR_MESSAGES.some((msg) => errorMessage.includes(msg));

    return isRetriableCode || isRetriableMessage;
  }

  /**
   * Create a delay promise
   * @param ms Delay in milliseconds
   * @returns Promise that resolves after the delay
   */
  static delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Execute an operation with a simple retry (no exponential backoff)
   * @param operation The async operation to retry
   * @param maxRetries Maximum number of retries
   * @param delay Fixed delay between retries
   * @returns Result of the operation
   */
  static async withSimpleRetry<T>(
    operation: () => Promise<T>,
    maxRetries = SOCIALS_CONFIG.retry.maxAttempts,
    delay = SOCIALS_CONFIG.retry.initialDelay,
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < maxRetries - 1) {
          await this.delay(delay);
        }
      }
    }

    throw lastError;
  }
}
