import type { GiveawayResponseDto } from "@bloxswaps/dto";
import env from "@web/env.mts";
import { api, handleError } from "./instance";

export const giveaway = {
  getFeed: async () => {
    try {
      const response = await api.get<{ data: GiveawayResponseDto[] }>(
        "/giveaways/feed",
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

export async function getGiveawayFeedCached(
  revalidateSeconds = 60,
): Promise<GiveawayResponseDto[]> {
  const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/giveaways/feed`, {
    next: { revalidate: revalidateSeconds },
    cache: "force-cache",
  });

  if (!res.ok) {
    throw new Error(
      `Failed to fetch giveaways: ${res.status} ${res.statusText}`,
    );
  }

  const json = (await res.json()) as { data: GiveawayResponseDto[] };
  return json.data ?? [];
}
