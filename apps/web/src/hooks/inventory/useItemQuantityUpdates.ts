import type { ItemQuantityMessageDto } from "@bloxswaps/dto";
import env from "@web/env.mts";
import { useProductsStore } from "@web/src/stores/products";
import { useEffect, useRef } from "react";

const SSE_URL = `${env.NEXT_PUBLIC_API_BASE_URI}/items/updates`;
const RECONNECT_DELAY_MS = 3000;
/** Batch SSE updates over this window to avoid per-message re-renders */
const BATCH_FLUSH_MS = 100;

export const ITEM_QUANTITY_UPDATE = "item:quantity-update";

export type ItemQuantityUpdate = Pick<
  ItemQuantityMessageDto,
  "appAvailableQuantity" | "userAvailableQuantity"
>;

export function useItemQuantityUpdates() {
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const pendingUpdates = useRef<Map<string, ItemQuantityUpdate>>(new Map());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function flushUpdates() {
      const updates = pendingUpdates.current;
      if (updates.size === 0) return;

      // Update Zustand stores directly in one pass — much cheaper than going
      // through TanStack Query → useEffect → setAll* which rebuilds entire
      // arrays, recalculates price ranges, and triggers full grid re-renders.
      useProductsStore.getState().batchUpdateQuantities(updates);

      // Dispatch events for cart clamping (lightweight listeners)
      for (const [itemDetailsId, quantities] of updates) {
        window.dispatchEvent(
          new CustomEvent(ITEM_QUANTITY_UPDATE, {
            detail: { itemDetailsId, ...quantities },
          }),
        );
      }

      updates.clear();
      flushTimerRef.current = null;
    }

    function connect() {
      const es = new EventSource(SSE_URL);
      eventSourceRef.current = es;

      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          const {
            itemDetailsId,
            appAvailableQuantity,
            userAvailableQuantity,
          }: ItemQuantityMessageDto = parsed.data ?? parsed;

          // Collect into batch instead of applying immediately
          pendingUpdates.current.set(itemDetailsId, {
            appAvailableQuantity,
            userAvailableQuantity,
          });

          // Schedule a single flush for the batch window
          if (!flushTimerRef.current) {
            flushTimerRef.current = setTimeout(flushUpdates, BATCH_FLUSH_MS);
          }
        } catch {
          // Ignore malformed messages
        }
      };

      es.onerror = () => {
        // Flush any pending updates before reconnecting
        flushUpdates();
        es.close();
        eventSourceRef.current = null;
        reconnectTimeoutRef.current = setTimeout(connect, RECONNECT_DELAY_MS);
      };
    }

    connect();

    return () => {
      // Flush remaining updates on cleanup
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      flushUpdates();
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };
  }, []);
}
