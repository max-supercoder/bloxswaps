import type { User as UserType } from '@bloxswaps/database';
import { apiService } from '@web/src/lib/api';
import { ApiError } from '@web/src/lib/api/instance';
import type { AxiosError } from 'axios';
import type { AdminApiService, AdminError } from '../types';

/**
 * Custom error class for admin API operations
 */
export class AdminApiError extends Error implements AdminError {
  code: string;
  details?: Error | AxiosError;

  constructor(code: string, message: string, details?: Error | AxiosError) {
    super(message);
    this.name = 'AdminApiError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Helper function to convert ApiError to AdminApiError
 */
const convertApiError = (error: unknown, operation: string): AdminApiError => {
  if (error instanceof ApiError) {
    return new AdminApiError(error.status ? `HTTP_${error.status}` : 'API_ERROR', error.message, {
      ...error,
      status: error.status,
    });
  }

  if (error instanceof Error) {
    return new AdminApiError('NETWORK_ERROR', error.message, error);
  }

  throw Error(`Unknown error occurred during ${operation} operation`, {
    cause: error,
  });
};

/**
 * Admin API service implementation
 * Currently only balance & moderation/system operations are wired to the backend
 */
export const createAdminApiService = (): AdminApiService => {
  return {
    // DISABLED: Backend not implemented yet - keeping for UI compatibility
    async findUser(username: string): Promise<UserType | null> {
      console.warn('findUser: Backend not implemented, returning null for username:', username);
      return null;
    },

    async adjustBalance(robloxUsername: string, amount: number): Promise<void> {
      if (!robloxUsername.trim()) {
        throw new AdminApiError('INVALID_INPUT', 'Username is required');
      }
      if (Number.isNaN(amount)) {
        throw new AdminApiError('INVALID_INPUT', 'Amount must be a number');
      }
      if (amount === 0) {
        throw new AdminApiError('INVALID_INPUT', 'Amount must be non-zero');
      }

      try {
        await apiService.admin.incrementUserBalance(robloxUsername, amount);
      } catch (error: unknown) {
        throw convertApiError(error, 'adjust balance');
      }
    },

    async banUser(robloxUsername: string, reason?: string): Promise<void> {
      if (!robloxUsername.trim()) {
        throw new AdminApiError('INVALID_INPUT', 'Username is required');
      }

      try {
        await apiService.admin.banUser(robloxUsername, reason);
      } catch (error: unknown) {
        throw convertApiError(error, 'ban user');
      }
    },

    async unbanUser(robloxUsername: string): Promise<void> {
      if (!robloxUsername.trim()) {
        throw new AdminApiError('INVALID_INPUT', 'Username is required');
      }

      try {
        await apiService.admin.unbanUser(robloxUsername);
      } catch (error: unknown) {
        throw convertApiError(error, 'unban user');
      }
    },

    async rescrapePrices(): Promise<void> {
      try {
        await apiService.admin.rescrapePrices();
      } catch (error: unknown) {
        throw convertApiError(error, 'rescrape prices');
      }
    },

    // DISABLED: Backend not implemented yet - keeping for UI compatibility
    async toggleTrading(_enabled: boolean): Promise<void> {
      console.warn('toggleTrading: Backend not implemented, operation disabled');
      // Simulate success for UI feedback
      return new Promise((resolve) => {
        setTimeout(() => resolve(), 500);
      });
    },

    // DISABLED: Backend not implemented yet - keeping for UI compatibility
    async restartBot(): Promise<void> {
      console.warn('restartBot: Backend not implemented, operation disabled');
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
export const isAdminApiError = (error): error is AdminApiError => {
  return error instanceof AdminApiError;
};

/**
 * Helper function to extract error message from any error type
 */
export const getErrorMessage = (error: AdminApiError | Error): string => {
  if (isAdminApiError(error)) {
    return error.message;
  }

  if (error?.message) {
    return error.message;
  }

  return 'An unexpected error occurred';
};

/**
 * Helper function to extract error code from any error type
 */
export const getErrorCode = (error): string => {
  if (isAdminApiError(error)) {
    return error.code;
  }

  return 'UNKNOWN_ERROR';
};
