import { Injectable } from "@nestjs/common";
import {
  RETRIABLE_ERROR_CODES,
  RETRIABLE_ERROR_MESSAGES,
  SOCIALS_CONFIG,
} from "./constants/social.constants";

@Injectable()
export class RetryService {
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
}
