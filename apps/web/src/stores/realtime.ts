import { REALTIME_EVENTS } from "@bloxswaps/common";
import type { ItemQuantityMessageDto, RealtimeEvent } from "@bloxswaps/dto";
import env from "@web/env.mts";
import { useAuthStore } from "./auth";
import { useBotLobbyStore } from "./botLobby";
import { useInventoryStore } from "./inventory";
import { useProductsStore } from "./products";
import { useSseStore } from "./sse";
import { useTradeStore } from "./trade";

const API = env.NEXT_PUBLIC_API_BASE_URI;

let initialized = false;

function track<S, T>(
  store: {
    getState: () => S;
    subscribe: (
      selector: (state: S) => T,
      listener: (value: T, prev: T) => void,
    ) => () => void;
  },
  selector: (state: S) => T,
  handler: (value: T, prev: T | null) => void,
) {
  handler(selector(store.getState()), null);
  store.subscribe(selector, handler);
}

export function initRealtime() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const sse = useSseStore.getState();

  sse.connect<ItemQuantityMessageDto>("items:updates", {
    url: `${API}/items/updates`,
    onPayload: (payload) =>
      useProductsStore.getState().enqueueItemQuantityUpdate(payload),
    onClose: () => useProductsStore.getState().flushItemQuantityUpdates(),
  });

  const syncSession = (isAuthenticated: boolean) => {
    if (!isAuthenticated) {
      sse.disconnect("realtime:updates");
      return;
    }
    sse.connect<RealtimeEvent>("realtime:updates", {
      url: `${API}/realtime/updates`,
      withCredentials: true,
      events: REALTIME_EVENTS,
      heartbeat: true,
      onPayload: (payload) => {
        if (payload.type === "trade") {
          useTradeStore.getState().applyTradeUpdate(payload.data);
          return;
        }
        if (payload.type === "inventory-request") {
          useInventoryStore
            .getState()
            .applyRequestCompletion(payload.data, payload.data.id);
          return;
        }
        if (payload.type === "balance") {
          useAuthStore
            .getState()
            .setSiteBalance(Number(payload.data.siteBalance));
          return;
        }
        if (payload.type === "bot-lobby") {
          useBotLobbyStore.getState().applyLobbyUpdate(payload.data);
        }
      },
      // Counts are replayed on (re)connect; clearing on close keeps stale ones from lingering.
      onClose: () => useBotLobbyStore.getState().clear(),
    });
  };
  track(useAuthStore, (s) => s.isAuthenticated, syncSession);
}
