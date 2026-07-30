import type { Bot } from "@bloxswaps/database";
import { LOBBY_POLL_INTERVAL_MS } from "@botops/src/constants/read-model";
import { commands } from "@botops/src/lib/api/commands";
import { useFeedStore } from "@botops/src/stores/feed";
import { useQuery } from "@tanstack/react-query";

export const lobbyKeys = {
  all: ["lobby"] as const,
  players: (botId: Bot["id"]) => [...lobbyKeys.all, "players", botId] as const,
};

// A live round trip into the bot's own VIP server, not a Redis read — hence the slower pace
export const useLobbyPlayers = (botId: Bot["id"]) => {
  const paused = useFeedStore((state) => state.paused);

  return useQuery({
    queryKey: lobbyKeys.players(botId),
    queryFn: () => commands.lobbyPlayers(botId),
    enabled: Boolean(botId),
    // A paused clock would clamp a leg that starts after the pause to 0s elapsed
    refetchInterval: paused ? false : LOBBY_POLL_INTERVAL_MS,
  });
};
