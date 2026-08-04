import type { Bot } from "@bloxswaps/database";
import { LIVE_TRADE_POLL_INTERVAL_MS } from "@botops/src/constants/read-model";
import { liveTrade } from "@botops/src/lib/api/live-trade";
import { useFeedStore } from "@botops/src/stores/feed";
import { useQuery } from "@tanstack/react-query";

export const liveTradeKeys = {
  all: ["live-trade"] as const,
  bot: (botId: Bot["id"]) => [...liveTradeKeys.all, botId] as const,
};

export const useLiveTrade = (botId: Bot["id"], enabled = true) => {
  const paused = useFeedStore((state) => state.paused);

  return useQuery({
    queryKey: liveTradeKeys.bot(botId),
    queryFn: () => liveTrade.read(botId),
    enabled: Boolean(botId) && enabled,
    refetchInterval: paused ? false : LIVE_TRADE_POLL_INTERVAL_MS,
  });
};
