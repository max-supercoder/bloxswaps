import type {
  InventoryRequestResponseDto,
  ItemQuantityMessageDto,
  TradeResponseDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";
import { useAuthStore } from "./auth";
import { useInventoryStore } from "./inventory";
import { useProductsStore } from "./products";
import { useSseStore } from "./sse";
import { useTradeStore } from "./trade";

const API = env.NEXT_PUBLIC_API_BASE_URI;

let initialized = false;

// Run `handler` with the current selected value, then again on every change.
// Folds the prime-then-subscribe boilerplate so each selector is written once.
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

// Wire every SSE stream once, on page load. The SSE transport (sse.ts) owns the
// sockets; here we only map store state → connections and payloads → store
// actions. All store access is via getState() so nothing is captured/stale.
export function initRealtime() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const sse = useSseStore.getState();

  // (1) Items - global singleton stream, connect immediately. Batches in the
  // products store; flush any buffered updates before a reconnect/teardown.
  sse.connect<ItemQuantityMessageDto>("items:updates", {
    url: `${API}/items/updates`,
    onPayload: (payload) =>
      useProductsStore.getState().enqueueItemQuantityUpdate(payload),
    onClose: () => useProductsStore.getState().flushItemQuantityUpdates(),
  });

  // (2) Trade - follows the active trade id.
  const syncTrade = (id: string | null, prevId: string | null) => {
    if (prevId) sse.disconnect(`trade:${prevId}`);
    if (!id) return;
    sse.connect<TradeResponseDto>(`trade:${id}`, {
      url: `${API}/trades/${id}/updates`,
      withCredentials: true,
      onPayload: (payload) =>
        useTradeStore.getState().applyTradeUpdate(payload),
    });
  };
  track(useTradeStore, (s) => s.activeTrade?.id ?? null, syncTrade);

  // (3) Inventory request - follows the active request id.
  const syncRequest = (id: string | null, prevId: string | null) => {
    if (prevId) sse.disconnect(`inventory-request:${prevId}`);
    if (!id) return;
    sse.connect<InventoryRequestResponseDto>(`inventory-request:${id}`, {
      url: `${API}/inventory/request/${id}/updates`,
      withCredentials: true,
      onPayload: (payload) =>
        useInventoryStore.getState().applyRequestCompletion(payload, id),
    });
  };
  track(
    useInventoryStore,
    (s) => s.inventoryRequest?.inventoryRequest.id ?? null,
    syncRequest,
  );

  // (4) Balance - one stream per authenticated session. The server replays the
  // current balance on connect and pushes every change (trade, bonus, affiliate
  // claim, admin grant), so the client never has to poll.
  const syncBalance = (isAuthenticated: boolean) => {
    if (!isAuthenticated) {
      sse.disconnect("balance");
      return;
    }
    sse.connect<UserBalanceResponseDto>("balance", {
      url: `${API}/account/balance/updates`,
      withCredentials: true,
      onPayload: (payload) =>
        useAuthStore.getState().setSiteBalance(Number(payload.siteBalance)),
    });
  };
  track(useAuthStore, (s) => s.isAuthenticated, syncBalance);
}
