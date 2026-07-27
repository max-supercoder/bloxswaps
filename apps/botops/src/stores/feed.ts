import { create } from "zustand";
import type { ConnectionState } from "../types/connection";

interface FeedState {
  // The one value the chip, banner and sidebar footer all read, so the three cannot disagree.
  connection: ConnectionState;
  paused: boolean;
  // Seconds the numbers on screen have been frozen. Only runs while connection is not "live".
  staleSeconds: number;
  // Epoch ms of the newest state we trust. This is the clock every age and elapsed time on
  // screen is measured against, and it stops advancing the moment the feed stops being live —
  // a dashboard that keeps counting after losing its socket looks identical to a fleet going dark.
  lastGoodAt: number;
}

interface FeedActions {
  setConnection: (connection: ConnectionState) => void;
  setPaused: (paused: boolean) => void;
  tick: () => void;
}

export const useFeedStore = create<FeedState & FeedActions>((set, get) => ({
  connection: "live",
  paused: false,
  staleSeconds: 0,
  lastGoodAt: Date.now(),

  // lastGoodAt stays frozen — the numbers on screen are still the ones from the last good read
  setConnection: (connection) => set({ connection, staleSeconds: 0 }),

  setPaused: (paused) =>
    set({
      paused,
      connection: paused ? "paused" : "live",
      staleSeconds: 0,
      lastGoodAt: Date.now(),
    }),

  tick: () => {
    if (get().connection !== "live") {
      set((state) => ({ staleSeconds: state.staleSeconds + 1 }));
      return;
    }
    set({ lastGoodAt: Date.now() });
  },
}));
