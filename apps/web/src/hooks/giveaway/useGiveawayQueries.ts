import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { giveaway } from "@web/src/lib/api/giveaway";

export const giveawayKeys = {
  all: ["giveaways"] as const,
  feed: () => [...giveawayKeys.all, "feed"] as const,
};

export const useGiveawayFeed = (initialData?: GiveawayResponseDto[]) => {
  return useQuery({
    queryKey: giveawayKeys.feed(),
    queryFn: giveaway.getFeed,
    staleTime: 60 * 1000,
    initialData,
    initialDataUpdatedAt: 0,
  });
};

export const useCompleteGiveawayTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: giveaway.completeTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: giveawayKeys.feed() });
    },
  });
};
