import { User as UserType } from '@bloxswaps/database';
import { UserBalanceResponseDto } from '@bloxswaps/dto';
import { api, handleError } from './instance';

// Types for admin operations
export type TradeWithItemDetails = {
  id: string;
  userId: string;
  status: string;
  createdAt: Date;
  updatedAt: Date | null;
  items: any[];
  user: UserType;
};

const incrementUserBalance = async (robloxUsername: string, siteBalanceIncrement: number) => {
  try {
    const { data } = await api.post<UserBalanceResponseDto>('/admin/user/increment-balance', {
      robloxUsername,
      siteBalanceIncrement,
    });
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

export const admin = {
  incrementUserBalance,
  banUser,
  unbanUser,
  rescrapePrices,
  //   fetchRecentTrades,
  //   fetchUserTrades,
  //   findUser,
  //   adjustBalance,
  //   toggleTrading,
  //   restartBot,
  // };
};
