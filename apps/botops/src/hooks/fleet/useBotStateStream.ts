"use client";

import type { Bot } from "@bloxswaps/database";
import { BOT_STATE_STREAM_PATH } from "@botops/src/constants/read-model";
import { useFeedStore } from "@botops/src/stores/feed";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { fleetKeys } from "./useFleetQuery";

// The delta only names a bot — the `bot:state:<botId>` hash stays the only thing the console renders
export const useBotStateStream = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const source = new EventSource(BOT_STATE_STREAM_PATH);

    source.onmessage = (event) => {
      // A paused feed freezes the clock every age is measured against, so a delta must not refetch
      if (useFeedStore.getState().paused) return;

      const { botId } = JSON.parse(event.data) as { botId: Bot["id"] };
      queryClient.invalidateQueries({ queryKey: fleetKeys.bot(botId) });
    };

    return () => source.close();
  }, [queryClient]);
};
