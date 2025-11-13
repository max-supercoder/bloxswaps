import { User as UserType } from "@bloxswaps/database";
import { addToast } from "@heroui/react";
import { useCallback } from "react";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../constants";
import { adminApiService, getErrorMessage, isAdminApiError } from "../services/adminApiService";
import {
  AdminApiService,
  AdminError,
  LoadingState,
  TradeWithItemDetails,
  UseAdminApiReturn,
} from "../types";

interface UseAdminApiProps {
  setIsLoading: (loading: Partial<LoadingState>) => void;
  setError: (error: AdminError | null) => void;
}

/**
 * Custom hook for admin API operations with error handling and loading states
 */
export const useAdminApi = ({ setIsLoading, setError }: UseAdminApiProps): UseAdminApiReturn => {
  // Helper function to handle loading state
  const withLoading = useCallback(
    async <T>(
      operation: keyof LoadingState,
      apiCall: () => Promise<T>,
      successMessage?: string,
    ): Promise<T | null> => {
      try {
        setIsLoading({ [operation]: true });
        setError(null);

        const result = await apiCall();

        if (successMessage) {
          addToast({
            title: "Success",
            description: successMessage,
            color: "success",
          });
        }

        return result;
      } catch (err) {
        const errorMessage = getErrorMessage(err);

        if (isAdminApiError(err)) {
          setError(err);
        } else {
          setError({
            code: "UNKNOWN_ERROR",
            message: errorMessage,
            details: err,
          });
        }

        addToast({
          title: "Error",
          description: errorMessage,
          color: "danger",
        });
        return null;
      } finally {
        setIsLoading({ [operation]: false });
      }
    },
    [setIsLoading, setError],
  );

  // Clear error state
  const clearError = useCallback(() => {
    setError(null);
  }, [setError]);

  // API service with enhanced error handling and loading states
  const api: AdminApiService = {
    fetchRecentTrades: useCallback(async (): Promise<TradeWithItemDetails[]> => {
      const result = await withLoading(
        "recentTrades",
        () => adminApiService.fetchRecentTrades(),
        SUCCESS_MESSAGES.TRADES_LOADED,
      );
      return result || [];
    }, [withLoading]),

    fetchUserTrades: useCallback(
      async (userId: string): Promise<TradeWithItemDetails[]> => {
        if (!userId.trim()) {
          addToast({
            title: "Error",
            description: ERROR_MESSAGES.INVALID_USER_ID,
            color: "danger",
          });
          return [];
        }

        const result = await withLoading("userTrades", () =>
          adminApiService.fetchUserTrades(userId),
        );
        return result || [];
      },
      [withLoading],
    ),

    findUser: useCallback(
      async (username: string): Promise<UserType | null> => {
        if (!username.trim()) {
          addToast({
            title: "Error",
            description: ERROR_MESSAGES.INVALID_USERNAME,
            color: "danger",
          });
          return null;
        }

        const result = await withLoading(
          "findUser",
          () => adminApiService.findUser(username),
          // Don't show success message for user not found case
        );

        if (!result) {
          // Don't show error toast here - let the UI handle the "not found" state gracefully
          return null;
        }

        // Only show success message when user is actually found
        addToast({
          title: "Success",
          description: SUCCESS_MESSAGES.USER_FOUND(username),
          color: "success",
        });
        return result;
      },
      [withLoading],
    ),

    adjustBalance: useCallback(
      async (robloxUsername: string, amount: number): Promise<void> => {
        if (!robloxUsername.trim()) {
          addToast({
            title: "Error",
            description: "Please select a user first",
            color: "danger",
          });
          return;
        }

        if (Number.isNaN(amount)) {
          addToast({
            title: "Error",
            description: ERROR_MESSAGES.INVALID_AMOUNT,
            color: "danger",
          });
          return;
        }

        const loadingKey = amount > 0 ? "addBalance" : "subtractBalance";

        await withLoading(loadingKey, () => adminApiService.adjustBalance(robloxUsername, amount));
      },
      [withLoading],
    ),

    banUser: useCallback(
      async (robloxUsername: string, reason?: string): Promise<void> => {
        if (!robloxUsername.trim()) {
          addToast({
            title: "Error",
            description: ERROR_MESSAGES.INVALID_USERNAME,
            color: "danger",
          });
          return;
        }

        await withLoading(
          "banUser",
          () => adminApiService.banUser(robloxUsername, reason),
          SUCCESS_MESSAGES.USER_BANNED(robloxUsername),
        );
      },
      [withLoading],
    ),

    unbanUser: useCallback(
      async (robloxUsername: string): Promise<void> => {
        if (!robloxUsername.trim()) {
          addToast({
            title: "Error",
            description: ERROR_MESSAGES.INVALID_USERNAME,
            color: "danger",
          });
          return;
        }

        await withLoading(
          "unbanUser",
          () => adminApiService.unbanUser(robloxUsername),
          SUCCESS_MESSAGES.USER_UNBANNED(robloxUsername),
        );
      },
      [withLoading],
    ),

    rescrapePrices: useCallback(async (): Promise<void> => {
      await withLoading(
        "rescrapePrices",
        () => adminApiService.rescrapePrices(),
        SUCCESS_MESSAGES.PRICES_SCRAPE_STARTED,
      );
    }, [withLoading]),

    toggleTrading: useCallback(
      async (enabled: boolean): Promise<void> => {
        const successMessage = enabled
          ? SUCCESS_MESSAGES.TRADING_ENABLED
          : SUCCESS_MESSAGES.TRADING_DISABLED;

        await withLoading(
          "toggleTrading",
          () => adminApiService.toggleTrading(enabled),
          successMessage,
        );
      },
      [withLoading],
    ),

    restartBot: useCallback(async (): Promise<void> => {
      await withLoading(
        "restartBot",
        () => adminApiService.restartBot(),
        SUCCESS_MESSAGES.BOT_RESTART_INITIATED,
      );
    }, [withLoading]),
  };

  return {
    api,
    clearError,
  };
};
