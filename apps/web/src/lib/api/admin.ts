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
    const { data } = await api.post<UserBalanceResponseDto>('/user/increment-balance', {
      robloxUsername,
      siteBalanceIncrement,
    });
    return data;
  } catch (error) {
    throw handleError(error, 'Failed to increment user balance');
  }
};

export const admin = {
  incrementUserBalance,
  //   fetchRecentTrades,
  //   fetchUserTrades,
  //   findUser,
  //   adjustBalance,
  //   toggleTrading,
  //   restartBot,
  // };
};
