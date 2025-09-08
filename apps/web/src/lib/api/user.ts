import { UserBalanceApiResponse } from '../../@types/api.responses';
import { api, handleError } from './instance';
import { Decimal } from 'decimal.js';

export const user = {
  getBalance: async () => {
    try {
      const response = await api.get<UserBalanceApiResponse>('/user/balance');
      return new Decimal(response.data.data.siteBalance);
    } catch (error) {
      throw handleError(error, 'Failed to fetch user balance');
    }
  },
};
