import type { Bot } from "@bloxswaps/database";
import { FLEET_POLL_INTERVAL_MS } from "@botops/src/constants/read-model";
import { fleet } from "@botops/src/lib/api/fleet";
import { useFeedStore } from "@botops/src/stores/feed";
import { useQuery } from "@tanstack/react-query";

export const fleetKeys = {
  all: ["fleet"] as const,
  list: () => [...fleetKeys.all, "list"] as const,
  bot: (botId: Bot["id"]) => [...fleetKeys.all, "bot", botId] as const,
};

// A paused feed freezes the clock ages are measured against, so the poll has to stop with it
export const useFleet = () => {
  const paused = useFeedStore((state) => state.paused);

  return useQuery({
    queryKey: fleetKeys.list(),
    queryFn: fleet.list,
    refetchInterval: paused ? false : FLEET_POLL_INTERVAL_MS,
    staleTime: FLEET_POLL_INTERVAL_MS,
  });
};

export const useBot = (botId: Bot["id"]) => {
  const paused = useFeedStore((state) => state.paused);

  return useQuery({
    queryKey: fleetKeys.bot(botId),
    queryFn: () => fleet.get(botId),
    enabled: Boolean(botId),
    refetchInterval: paused ? false : FLEET_POLL_INTERVAL_MS,
    staleTime: FLEET_POLL_INTERVAL_MS,
  });
};
