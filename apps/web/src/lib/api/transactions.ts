import type { TransactionResponseDto } from "@bloxswaps/dto";
import { api, handleError } from "./instance";

export const transactions = {
  getUserTransactions: async () => {
    try {
      const response =
        await api.get<ApiResponse<TransactionResponseDto[]>>("/transactions");
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch transactions");
    }
  },
};
