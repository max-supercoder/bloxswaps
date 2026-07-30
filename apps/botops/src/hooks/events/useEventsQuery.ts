import { EVENTS_POLL_INTERVAL_MS } from "@botops/src/constants/read-model";
import { events } from "@botops/src/lib/api/events";
import { useFeedStore } from "@botops/src/stores/feed";
import type { FleetEvent } from "@botops/src/types/fleet-event";
import { useQuery } from "@tanstack/react-query";

export const eventKeys = {
  all: ["events"] as const,
  list: (after: FleetEvent["id"] | null) =>
    [...eventKeys.all, "list", after] as const,
};

// null asks for the latest page; a cursor backfills only what is newer than it
export const useEvents = (after: FleetEvent["id"] | null) => {
  const paused = useFeedStore((state) => state.paused);

  return useQuery({
    queryKey: eventKeys.list(after),
    queryFn: () => events.list(after),
    // A paused clock would clamp an event polled in after the pause to 0s
    refetchInterval: paused ? false : EVENTS_POLL_INTERVAL_MS,
    staleTime: EVENTS_POLL_INTERVAL_MS,
  });
};
