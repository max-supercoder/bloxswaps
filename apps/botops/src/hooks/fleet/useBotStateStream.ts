"use client";

import type { Bot } from "@bloxswaps/database";
import { BOT_STATE_STREAM_PATH } from "@botops/src/constants/read-model";
import { useFeedStore } from "@botops/src/stores/feed";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { fleetKeys } from "./useFleetQuery";

// apps/bot announces a delta and this re-reads that bot — the notification never carries state, so
// the `bot:state:<botId>` hash stays the only thing the console renders from.
//
// EventSource owns its own reconnect: a dropped stream is retried on a backoff and the fleet poll
// covers the gap, so the only thing to own here is closing it when the console unmounts.
//
// One refetch per delta, deliberately. apps/bot's publishAll refreshes every bot every 30s, so this
// handler is where a burst would be coalesced into one invalidate — but that is a trade of latency
// for requests, and neither side of it has been measured yet.
export const useBotStateStream = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const source = new EventSource(BOT_STATE_STREAM_PATH);

    source.onmessage = (event) => {
      // A paused feed freezes the clock every age on screen is measured against, so an arriving
      // delta must not refetch into it — the same gate useFleet and useRunCommand apply.
      if (useFeedStore.getState().paused) return;

      const { botId } = JSON.parse(event.data) as { botId: Bot["id"] };
      queryClient.invalidateQueries({ queryKey: fleetKeys.bot(botId) });
    };

    return () => source.close();
  }, [queryClient]);
};
