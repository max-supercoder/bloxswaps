import type { ItemQuantityMessageDto } from "@bloxswaps/dto";
import { useQueryClient } from "@tanstack/react-query";
import type { InventoryItem } from "@web/src/@types/api.responses";
import { useEffect, useRef } from "react";

const SSE_URL = `${process.env.NEXT_PUBLIC_API_BASE_URI}/items/updates`;
const RECONNECT_DELAY_MS = 3000;

export const ITEM_QUANTITY_UPDATE = "item:quantity-update";

export function useItemQuantityUpdates() {
  const queryClient = useQueryClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(() => {
    function connect() {
      const es = new EventSource(SSE_URL);
      eventSourceRef.current = es;

      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          const { itemDetailsId, availableQuantity }: ItemQuantityMessageDto =
            parsed.data ?? parsed;

          queryClient.setQueryData<InventoryItem[]>(
            ["trade-mm2", "site-items"],
            (old) =>
              old?.map((item) =>
                item.id === itemDetailsId
                  ? { ...item, availableQuantity }
                  : item,
              ),
          );

          window.dispatchEvent(
            new CustomEvent(ITEM_QUANTITY_UPDATE, {
              detail: { itemDetailsId, availableQuantity },
            }),
          );
        } catch {
          // Ignore malformed messages
        }
      };

      es.onerror = () => {
        es.close();
        eventSourceRef.current = null;
        reconnectTimeoutRef.current = setTimeout(connect, RECONNECT_DELAY_MS);
      };
    }

    connect();

    return () => {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };
  }, [queryClient]);
}
