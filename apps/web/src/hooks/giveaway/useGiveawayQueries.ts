import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { giveaway } from "@web/src/lib/api/giveaway";

export const giveawayKeys = {
  all: ["giveaways"] as const,
  feeds: () => [...giveawayKeys.all, "feed"] as const,
  feed: (languageCode: GiveawayResponseDto["languageCode"]) =>
    [...giveawayKeys.feeds(), languageCode] as const,
  winners: () => [...giveawayKeys.all, "winners"] as const,
};

export const useGiveawayFeed = (
  languageCode: GiveawayResponseDto["languageCode"],
  initialData?: GiveawayResponseDto[],
) =>
  useQuery({
    queryKey: giveawayKeys.feed(languageCode),
    queryFn: () => giveaway.getFeed(languageCode),
    staleTime: 60 * 1000,
    initialData,
    initialDataUpdatedAt: 0,
  });

export const useRecentWinners = () =>
  useQuery({
    queryKey: giveawayKeys.winners(),
    queryFn: giveaway.getRecentWinners,
    staleTime: 60 * 1000,
  });

export const useCompleteGiveawayTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: giveaway.completeTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: giveawayKeys.feeds() });
    },
  });
};
