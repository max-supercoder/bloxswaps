import {
  isRateLimited,
  RobloxApiError,
  rateLimitResetMs,
} from "@bloxswaps/roblox";
import { Injectable } from "@nestjs/common";
import {
  RETRIABLE_ERROR_CODES,
  RETRIABLE_ERROR_MESSAGES,
  SOCIALS_CONFIG,
} from "./constants/social.constants";

// A non-throttled 4xx is permanent (e.g. "friend request already exists"); retrying it only spends the
// endpoint's budget and manufactures the 429 that follows.
export function isRetriableRobloxError(error: unknown): boolean {
  if (!(error instanceof RobloxApiError)) return true;
  if (isRateLimited(error)) return true;
  return error.status < 400 || error.status >= 500;
}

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

        // A rate-limited call only clears when Roblox's window resets; exponential backoff would burn
        // the remaining attempts inside that same window.
        const delay =
          error instanceof RobloxApiError && isRateLimited(error)
            ? rateLimitResetMs(error)
            : Math.min(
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
