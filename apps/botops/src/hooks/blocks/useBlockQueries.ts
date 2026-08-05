import type { Bot } from "@bloxswaps/database";
import { blocks } from "@botops/src/lib/api/blocks";
import { useFeedStore } from "@botops/src/stores/feed";
import type { Blocklist } from "@botops/src/types/block";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// Changes only when someone acts on it, and a fresh read is a paginated round trip per bot
const BLOCKLIST_POLL_INTERVAL_MS = 60_000;

export const blockKeys = {
  all: ["blocks"] as const,
  bot: (botId: Bot["id"]) => [...blockKeys.all, botId] as const,
};

export const useBlocklist = (botId: Bot["id"]) => {
  const paused = useFeedStore((state) => state.paused);

  return useQuery({
    queryKey: blockKeys.bot(botId),
    queryFn: () => blocks.list(botId),
    enabled: Boolean(botId),
    refetchInterval: paused ? false : BLOCKLIST_POLL_INTERVAL_MS,
  });
};

export const useBlockUser = (botId: Bot["id"]) => {
  const queryClient = useQueryClient();
  const paused = useFeedStore((state) => state.paused);

  return useMutation({
    mutationFn: (userId: Blocklist["userIds"][number]) =>
      blocks.block(botId, userId),
    // Roblox is the source of truth, so re-read rather than assume the block took.
    // invalidateQueries ignores refetchInterval, so the pause gate is repeated here.
    onSettled: () => {
      if (!paused)
        queryClient.invalidateQueries({ queryKey: blockKeys.bot(botId) });
    },
  });
};

export const useUnblockUser = (botId: Bot["id"]) => {
  const queryClient = useQueryClient();
  const paused = useFeedStore((state) => state.paused);

  return useMutation({
    mutationFn: (userId: Blocklist["userIds"][number]) =>
      blocks.unblock(botId, userId),
    onSettled: () => {
      if (!paused)
        queryClient.invalidateQueries({ queryKey: blockKeys.bot(botId) });
    },
  });
};
