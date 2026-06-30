import type { GiveawayTask, GiveawayTaskCompletion } from "@bloxswaps/database";
import type { GiveawayResponseDto } from "@bloxswaps/dto";
import env from "@web/env.mts";
import { api, handleError } from "./instance";

export const giveaway = {
  getTaskCompletions: async (giveawayId: GiveawayResponseDto["id"]) => {
    try {
      const response = await api.get<{
        data: Pick<GiveawayTaskCompletion, "giveawayTaskId">[];
      }>(`/giveaways/${giveawayId}/completions`);
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch giveaway task completions");
    }
  },
  completeTask: async (giveawayTaskId: GiveawayTask["id"]) => {
    try {
      await api.post(`/giveaways/tasks/${giveawayTaskId}/completions`);
    } catch (error) {
      throw handleError(error, "Failed to complete giveaway task");
    }
  },
};

export async function getActiveGiveawaysCached(
  languageCode: GiveawayResponseDto["languageCode"],
  revalidateSeconds = 60,
): Promise<GiveawayResponseDto[]> {
  const res = await fetch(
    `${env.NEXT_PUBLIC_API_BASE_URI}/giveaways/active?languageCode=${languageCode}`,
    {
      next: { revalidate: revalidateSeconds },
      cache: "force-cache",
    },
  );

  if (!res.ok) {
    throw new Error(
      `Failed to fetch giveaways: ${res.status} ${res.statusText}`,
    );
  }

  const json = (await res.json()) as { data: GiveawayResponseDto[] };
  return json.data ?? [];
}

export async function getRecentWinnersCached(
  revalidateSeconds = 60,
): Promise<GiveawayResponseDto[]> {
  const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/giveaways/winners`, {
    next: { revalidate: revalidateSeconds },
    cache: "force-cache",
  });

  if (!res.ok) {
    throw new Error(
      `Failed to fetch recent winners: ${res.status} ${res.statusText}`,
    );
  }

  const json = (await res.json()) as { data: GiveawayResponseDto[] };
  return json.data ?? [];
}
