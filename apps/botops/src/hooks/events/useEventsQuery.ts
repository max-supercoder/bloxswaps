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

// Pass the cursor the screen already holds to backfill only what is newer; null asks for the
// latest page, which is what every screen wants on first paint.
export const useEvents = (after: FleetEvent["id"] | null) => {
  const paused = useFeedStore((state) => state.paused);

  return useQuery({
    queryKey: eventKeys.list(after),
    queryFn: () => events.list(after),
    // A paused feed freezes the clock these rows are aged against, so an event polled in after the
    // pause would clamp to 0s and read as the freshest thing on the board
    refetchInterval: paused ? false : EVENTS_POLL_INTERVAL_MS,
    staleTime: EVENTS_POLL_INTERVAL_MS,
  });
};
