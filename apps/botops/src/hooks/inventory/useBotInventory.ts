import type { Bot } from "@bloxswaps/database";
import { FLEET_POLL_INTERVAL_MS } from "@botops/src/constants/read-model";
import { inventory } from "@botops/src/lib/api/inventory";
import { useFeedStore } from "@botops/src/stores/feed";
import { useQuery } from "@tanstack/react-query";

export const inventoryKeys = {
  all: ["inventory"] as const,
  bot: (botId: Bot["id"]) => [...inventoryKeys.all, botId] as const,
};

// A redis + Postgres read, so it paces with the fleet rather than the slower live-lobby reads
export const useBotInventory = (botId: Bot["id"]) => {
  const paused = useFeedStore((state) => state.paused);

  return useQuery({
    queryKey: inventoryKeys.bot(botId),
    queryFn: () => inventory.read(botId),
    enabled: Boolean(botId),
    refetchInterval: paused ? false : FLEET_POLL_INTERVAL_MS,
    staleTime: FLEET_POLL_INTERVAL_MS,
  });
};
