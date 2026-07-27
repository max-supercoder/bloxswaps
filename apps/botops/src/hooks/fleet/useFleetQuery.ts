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

// A paused feed stops the clock every age on screen is measured against, so the snapshots have to
// stop with it — polling on would read arriving timestamps against a frozen clock and clamp every
// age to 0s, which is the one reading that says the fleet is perfectly fresh.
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
