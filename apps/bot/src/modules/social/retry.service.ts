import { Injectable } from "@nestjs/common";
import {
  RETRIABLE_ERROR_CODES,
  RETRIABLE_ERROR_MESSAGES,
  SOCIALS_CONFIG,
} from "./constants/social.constants";

/**
 * Service for handling operation retries with exponential backoff
 */
@Injectable()
export class RetryService {
  /**
   * Execute an operation with exponential backoff retry logic
   * @param operation The async operation to retry
   * @param maxRetries Maximum number of retries
   * @param initialDelay Initial delay in milliseconds
   * @param isRetriable Function to determine if an error should trigger a retry
   * @returns Result of the operation
   */
  async withBackoff<T>(
    operation: () => Promise<T>,
    maxRetries = SOCIALS_CONFIG.retry.maxAttempts,
    initialDelay = SOCIALS_CONFIG.retry.initialDelay,
    isRetriable: (error: unknown) => boolean = () => true,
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

        const delay = Math.min(
          initialDelay * 2 ** attempt,
          SOCIALS_CONFIG.retry.maxDelay,
        );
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
  async withTimeout<T>(
    operation: () => Promise<T>,
    timeoutMs: number,
  ): Promise<T> {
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
  isNetworkError(error: unknown): boolean {
    if (!error) return false;

    const errorObj = error as Record<string, unknown>;
    const errorMessage = (errorObj.message as string) || "";
    const errorCode = (errorObj.code as string) || "";

    const isRetriableCode = (
      RETRIABLE_ERROR_CODES as readonly string[]
    ).includes(errorCode);
    const isRetriableMessage = RETRIABLE_ERROR_MESSAGES.some((msg) =>
      errorMessage.includes(msg),
    );

    return isRetriableCode || isRetriableMessage;
  }

  /**
   * Create a delay promise
   * @param ms Delay in milliseconds
   * @returns Promise that resolves after the delay
   */
  delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Execute an operation with a simple retry (no exponential backoff)
   * @param operation The async operation to retry
   * @param maxRetries Maximum number of retries
   * @param delayMs Fixed delay between retries
   * @returns Result of the operation
   */
  async withSimpleRetry<T>(
    operation: () => Promise<T>,
    maxRetries = SOCIALS_CONFIG.retry.maxAttempts,
    delayMs = SOCIALS_CONFIG.retry.initialDelay,
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < maxRetries - 1) {
          await this.delay(delayMs);
        }
      }
    }

    throw lastError;
  }
}
