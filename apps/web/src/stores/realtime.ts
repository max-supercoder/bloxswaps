import type {
  InventoryRequestResponseDto,
  ItemQuantityMessageDto,
  TradeResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";
import { useInventoryStore } from "./inventory";
import { useProductsStore } from "./products";
import { useSseStore } from "./sse";
import { useTradeStore } from "./trade";

const API = env.NEXT_PUBLIC_API_BASE_URI;

let initialized = false;

// Wire every SSE stream once, on page load. The SSE transport (sse.ts) owns the
// sockets; here we only map store state → connections and payloads → store
// actions. All store access is via getState() so nothing is captured/stale.
export function initRealtime() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const sse = useSseStore.getState();

  // (1) Items - global singleton stream, connect immediately. Batches in the
  // products store; flush any buffered updates before a reconnect/teardown.
  sse.connect("items:updates", {
    url: `${API}/items/updates`,
    onPayload: (payload) =>
      useProductsStore
        .getState()
        .enqueueItemQuantityUpdate(payload as ItemQuantityMessageDto),
    onClose: () => useProductsStore.getState().flushItemQuantityUpdates(),
  });

  // (2) Trade - follows the active trade id.
  const syncTrade = (id: string | null, prevId: string | null) => {
    if (prevId) sse.disconnect(`trade:${prevId}`);
    if (!id) return;
    sse.connect(`trade:${id}`, {
      url: `${API}/trades/${id}/updates`,
      withCredentials: true,
      onPayload: (payload) =>
        useTradeStore.getState().applyTradeUpdate(payload as TradeResponseDto),
    });
  };
  // Prime against the current value, then track changes - subscribe only fires
  // on subsequent changes, not the value present at init.
  syncTrade(useTradeStore.getState().activeTrade?.id ?? null, null);
  useTradeStore.subscribe((s) => s.activeTrade?.id ?? null, syncTrade);

  // (3) Inventory request - follows the active request id.
  const syncRequest = (id: string | null, prevId: string | null) => {
    if (prevId) sse.disconnect(`inventory-request:${prevId}`);
    if (!id) return;
    sse.connect(`inventory-request:${id}`, {
      url: `${API}/inventory/request/${id}/updates`,
      withCredentials: true,
      onPayload: (payload) =>
        useInventoryStore
          .getState()
          .applyRequestCompletion(payload as InventoryRequestResponseDto, id),
    });
  };
  syncRequest(
    useInventoryStore.getState().inventoryRequest?.inventoryRequest.id ?? null,
    null,
  );
  useInventoryStore.subscribe(
    (s) => s.inventoryRequest?.inventoryRequest.id ?? null,
    syncRequest,
  );
}
