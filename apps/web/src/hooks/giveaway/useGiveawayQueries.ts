import type {
  GiveawayTask,
  GiveawayTaskCompletion,
  User,
} from "@bloxswaps/database";
import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { giveaway } from "@web/src/lib/api/giveaway";
import { useAuthStore } from "@web/src/stores/auth";

export const giveawayKeys = {
  all: ["giveaways"] as const,
  feeds: () => [...giveawayKeys.all, "feed"] as const,
  feed: (languageCode: GiveawayResponseDto["languageCode"]) =>
    [...giveawayKeys.feeds(), languageCode] as const,
  taskCompletions: () => [...giveawayKeys.all, "task-completions"] as const,
  taskCompletion: (
    giveawayId: GiveawayResponseDto["id"],
    userId: User["id"] | undefined,
  ) => [...giveawayKeys.taskCompletions(), giveawayId, userId] as const,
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

export const useGiveawayTaskCompletions = (
  giveawayId: GiveawayResponseDto["id"],
) => {
  const userId = useAuthStore((state) => state.user?.id);

  return useQuery({
    queryKey: giveawayKeys.taskCompletion(giveawayId, userId),
    queryFn: () => giveaway.getTaskCompletions(giveawayId),
    enabled: !!userId,
    staleTime: 60 * 1000,
    select: (completions) =>
      new Set(completions.map(({ giveawayTaskId }) => giveawayTaskId)),
  });
};

export const useRecentWinners = () =>
  useQuery({
    queryKey: giveawayKeys.winners(),
    queryFn: giveaway.getRecentWinners,
    staleTime: 60 * 1000,
  });

type CompleteGiveawayTaskVariables = {
  giveawayId: GiveawayResponseDto["id"];
  giveawayTaskId: GiveawayTask["id"];
};

type TaskCompletions = Pick<GiveawayTaskCompletion, "giveawayTaskId">[];

export const useCompleteGiveawayTask = () => {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);

  return useMutation({
    mutationFn: ({ giveawayTaskId }: CompleteGiveawayTaskVariables) =>
      giveaway.completeTask(giveawayTaskId),
    // Optimistically mark the task complete so the card and entry panel flip instantly.
    onMutate: async ({ giveawayId, giveawayTaskId }) => {
      const queryKey = giveawayKeys.taskCompletion(giveawayId, userId);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TaskCompletions>(queryKey);
      queryClient.setQueryData<TaskCompletions>(queryKey, (current = []) =>
        current.some((c) => c.giveawayTaskId === giveawayTaskId)
          ? current
          : [...current, { giveawayTaskId }],
      );
      return { queryKey, previous };
    },
    onError: (_error, _variables, context) => {
      if (context) {
        queryClient.setQueryData(context.queryKey, context.previous);
      }
    },
    onSettled: (_data, _error, { giveawayId }) => {
      queryClient.invalidateQueries({
        queryKey: giveawayKeys.taskCompletion(giveawayId, userId),
      });
    },
  });
};
