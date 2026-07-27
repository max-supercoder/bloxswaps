import type { Bot } from "@bloxswaps/database";
import { LOBBY_POLL_INTERVAL_MS } from "@botops/src/constants/read-model";
import { commands } from "@botops/src/lib/api/commands";
import { useFeedStore } from "@botops/src/stores/feed";
import { useQuery } from "@tanstack/react-query";

export const lobbyKeys = {
  all: ["lobby"] as const,
  players: (botId: Bot["id"]) => [...lobbyKeys.all, "players", botId] as const,
};

// This is a live round trip into the bot's own VIP server, not a Redis read, so it is paced slower
// than the fleet snapshots and only runs once a bot is picked.
export const useLobbyPlayers = (botId: Bot["id"]) => {
  const paused = useFeedStore((state) => state.paused);

  return useQuery({
    queryKey: lobbyKeys.players(botId),
    queryFn: () => commands.lobbyPlayers(botId),
    enabled: Boolean(botId),
    // A paused feed freezes the clock the mid-trade banner ages against, so a leg that starts after
    // the pause would clamp to 0s elapsed while it walks toward the self-cancel cap
    refetchInterval: paused ? false : LOBBY_POLL_INTERVAL_MS,
  });
};
