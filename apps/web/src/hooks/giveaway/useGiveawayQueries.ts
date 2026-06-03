import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { giveaway } from "@web/src/lib/api/giveaway";

const giveawayKeys = {
  all: ["giveaways"] as const,
  active: () => [...giveawayKeys.all, "active"] as const,
};

export const useActiveGiveaways = () => {
  return useQuery({
    queryKey: giveawayKeys.active(),
    queryFn: giveaway.getActive,
    staleTime: 60 * 1000,
  });
};

export const useCompleteGiveawayTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: giveaway.completeTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: giveawayKeys.active() });
    },
  });
};
