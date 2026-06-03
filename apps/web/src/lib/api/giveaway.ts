import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { api, handleError } from "./instance";

export const giveaway = {
  getActive: async () => {
    try {
      const response = await api.get<{ data: GiveawayResponseDto[] }>(
        "/giveaways/active",
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch giveaways");
    }
  },
  completeTask: async (giveawayTaskId: number) => {
    try {
      await api.post(`/giveaways/tasks/${giveawayTaskId}/completions`);
    } catch (error) {
      throw handleError(error, "Failed to complete giveaway task");
    }
  },
};
