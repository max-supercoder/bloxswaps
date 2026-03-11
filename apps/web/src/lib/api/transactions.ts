import type { UserTransactionsApiResponse } from "../../@types/api.responses";
import { api, handleError } from "./instance";

export const transactions = {
  getUserTransactions: async () => {
    try {
      const response =
        await api.get<UserTransactionsApiResponse>("/transactions");
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch transactions");
    }
  },
};
