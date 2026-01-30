import type { UserBalanceResponseDto } from '@bloxswaps/dto';
import type { ApiResponse, TradeHistoryResponse } from '@web/src/@types/api.responses';
import { api, handleError } from './instance';

const incrementUserBalance = async (robloxUsername: string, siteBalanceIncrement: number) => {
  try {
    const { data } = await api.post<ApiResponse<UserBalanceResponseDto>>(
      '/admin/user/increment-balance',
      {
        robloxUsername,
        siteBalanceIncrement,
      }
    );
    return data;
  } catch (error) {
    throw handleError(error, 'Failed to increment user balance');
  }
};

const banUser = async (robloxUsername: string, reason?: string) => {
  try {
    await api.post('/admin/user/ban', {
      robloxUsername,
      reason,
    });
  } catch (error) {
    throw handleError(error, 'Failed to ban user');
  }
};

const unbanUser = async (robloxUsername: string) => {
  try {
    await api.post('/admin/user/unban', {
      robloxUsername,
    });
  } catch (error) {
    throw handleError(error, 'Failed to unban user');
  }
};

const rescrapePrices = async () => {
  try {
    await api.post('/admin/prices/rescrape');
  } catch (error) {
    throw handleError(error, 'Failed to rescrape prices');
  }
};

const fetchUserTrades = async (robloxUsername: string) => {
  try {
    const { data } = await api.get<TradeHistoryResponse>(`/admin/trades/user/${robloxUsername}`);
    return data.data;
  } catch (error) {
    throw handleError(error, 'Failed to fetch user trades');
  }
};

export const admin = {
  incrementUserBalance,
  banUser,
  unbanUser,
  rescrapePrices,
  fetchUserTrades,
};
