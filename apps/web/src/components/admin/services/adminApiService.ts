import { User as UserType } from "@bloxswaps/database";
import { apiService } from "@web/src/lib/api";
import { ApiError } from "@web/src/lib/api/instance";
import { AdminApiService, AdminError, TradeWithItemDetails } from "../types";

/**
 * Custom error class for admin API operations
 */
export class AdminApiError extends Error implements AdminError {
  code: string;
  details?: any;

  constructor(code: string, message: string, details?: any) {
    super(message);
    this.name = "AdminApiError";
    this.code = code;
    this.details = details;
  }
}

/**
 * Helper function to convert ApiError to AdminApiError
 */
const convertApiError = (error: any, operation: string): AdminApiError => {
  if (error instanceof ApiError) {
    return new AdminApiError(error.status ? `HTTP_${error.status}` : "API_ERROR", error.message, {
      status: error.status,
    });
  }

  if (error?.message) {
    return new AdminApiError("NETWORK_ERROR", error.message, error);
  }

  return new AdminApiError("UNKNOWN_ERROR", `Failed to ${operation}`, error);
};

/**
 * Admin API service implementation
 * Currently only balance & moderation/system operations are wired to the backend
 */
export const createAdminApiService = (): AdminApiService => {
  return {
    // DISABLED: Backend not implemented yet - keeping for UI compatibility
    async fetchRecentTrades(): Promise<TradeWithItemDetails[]> {
      console.warn("fetchRecentTrades: Backend not implemented, returning empty array");
      return [];
    },

    // DISABLED: Backend not implemented yet - keeping for UI compatibility
    async fetchUserTrades(userId: string): Promise<TradeWithItemDetails[]> {
      console.warn(
        "fetchUserTrades: Backend not implemented, returning empty array for userId:",
        userId,
      );
      return [];
    },

    // DISABLED: Backend not implemented yet - keeping for UI compatibility
    async findUser(username: string): Promise<UserType | null> {
      console.warn("findUser: Backend not implemented, returning null for username:", username);
      return null;
    },

    async adjustBalance(robloxUsername: string, amount: number): Promise<void> {
      if (!robloxUsername.trim()) {
        throw new AdminApiError("INVALID_INPUT", "Username is required");
      }
      if (Number.isNaN(amount)) {
        throw new AdminApiError("INVALID_INPUT", "Amount must be a number");
      }
      if (amount === 0) {
        throw new AdminApiError("INVALID_INPUT", "Amount must be non-zero");
      }

      try {
        await apiService.admin.incrementUserBalance(robloxUsername, amount);
      } catch (error: any) {
        throw convertApiError(error, "adjust balance");
      }
    },

    async banUser(robloxUsername: string, reason?: string): Promise<void> {
      if (!robloxUsername.trim()) {
        throw new AdminApiError("INVALID_INPUT", "Username is required");
      }

      try {
        await apiService.admin.banUser(robloxUsername, reason);
      } catch (error: any) {
        throw convertApiError(error, "ban user");
      }
    },

    async unbanUser(robloxUsername: string): Promise<void> {
      if (!robloxUsername.trim()) {
        throw new AdminApiError("INVALID_INPUT", "Username is required");
      }

      try {
        await apiService.admin.unbanUser(robloxUsername);
      } catch (error: any) {
        throw convertApiError(error, "unban user");
      }
    },

    async rescrapePrices(): Promise<void> {
      try {
        await apiService.admin.rescrapePrices();
      } catch (error: any) {
        throw convertApiError(error, "rescrape prices");
      }
    },

    // DISABLED: Backend not implemented yet - keeping for UI compatibility
    async toggleTrading(_enabled: boolean): Promise<void> {
      console.warn("toggleTrading: Backend not implemented, operation disabled");
      // Simulate success for UI feedback
      return new Promise((resolve) => {
        setTimeout(() => resolve(), 500);
      });
    },

    // DISABLED: Backend not implemented yet - keeping for UI compatibility
    async restartBot(): Promise<void> {
      console.warn("restartBot: Backend not implemented, operation disabled");
      // Simulate success for UI feedback
      return new Promise((resolve) => {
        setTimeout(() => resolve(), 1000);
      });
    },
  };
};

/**
 * Default admin API service instance
 */
export const adminApiService = createAdminApiService();

/**
 * Type guard to check if an error is an AdminApiError
 */
export const isAdminApiError = (error: any): error is AdminApiError => {
  return error instanceof AdminApiError;
};

/**
 * Helper function to extract error message from any error type
 */
export const getErrorMessage = (error: any): string => {
  if (isAdminApiError(error)) {
    return error.message;
  }

  if (error?.message) {
    return error.message;
  }

  return "An unexpected error occurred";
};

/**
 * Helper function to extract error code from any error type
 */
export const getErrorCode = (error: any): string => {
  if (isAdminApiError(error)) {
    return error.code;
  }

  return "UNKNOWN_ERROR";
};
