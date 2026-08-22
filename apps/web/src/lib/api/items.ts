import type { ItemDetails } from "@bloxswaps/database";
import type { ItemHoldersResponseDto } from "@bloxswaps/dto";
import { api, handleError } from "./instance";

export const items = {
  getHolders: async (itemDetailsId: ItemDetails["id"]) => {
    try {
      const response = await api.get<ApiResponse<ItemHoldersResponseDto>>(
        `/items/${itemDetailsId}/holders`,
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch item holders");
    }
  },
};
