import type { InventoryRequestResponseDto } from "@bloxswaps/dto";
import { toast } from "@heroui/react";
import env from "@web/env.mts";
import { useCallback, useEffect, useRef } from "react";
import { useInventoryStore } from "../../stores/inventory";
import { useFetchUserInventory } from "./useInventory";
import { InventoryViewMode } from "./useSendInventorySync";

const RECONNECT_DELAY_MS = 3000;

export const useInventoryRequestUpdates = () => {
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const {
    inventoryRequest,
    setInventoryRequest,
    setSendTradeActiveTab,
    setUserInventory,
  } = useInventoryStore();
  const { fetchUserInventory } = useFetchUserInventory();

  const closeConnection = useCallback(() => {
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }, []);

  const handleCompletion = useCallback(async () => {
    closeConnection();

    // Clear the request from the store first. This allows UI components
    // to react accordingly, such as closing the inventory request modal.
    setInventoryRequest(null);

    toast.success("Inventory request completed", {
      description: "Your inventory has been updated",
    });
    setSendTradeActiveTab(InventoryViewMode.USER);
    const userInventoryResponseData = await fetchUserInventory();
    if (userInventoryResponseData.data) {
      setUserInventory(userInventoryResponseData.data);
    }
  }, [
    closeConnection,
    fetchUserInventory,
    setInventoryRequest,
    setSendTradeActiveTab,
    setUserInventory,
  ]);

  // Keep a fresh ref so the connect effect doesn't tear down and reconnect
  // every time the handler closure is recreated.
  const handleCompletionRef = useRef(handleCompletion);
  handleCompletionRef.current = handleCompletion;

  const requestId = inventoryRequest?.inventoryRequest.id ?? null;

  useEffect(() => {
    if (!requestId) {
      closeConnection();
      return;
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const url = `${env.NEXT_PUBLIC_API_BASE_URI}/inventory/request/${requestId}/updates`;
      const es = new EventSource(url, { withCredentials: true });
      eventSourceRef.current = es;

      // Server replays current state on connect, then emits a final
      // snapshot once the bot marks the request complete.
      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed?.data?.type === "ping") return; // keepalive, not a request
          const payload: InventoryRequestResponseDto = parsed.data ?? parsed;
          if (!payload.completedAt) return;

          // Re-check the store: if another in-flight message already cleared
          // the request, bail out to avoid double toast + double refetch.
          const currentRequestId =
            useInventoryStore.getState().inventoryRequest?.inventoryRequest
              .id ?? null;
          if (currentRequestId !== requestId) return;

          handleCompletionRef.current();
        } catch (error) {
          console.error("Failed to parse inventory request update:", error);
        }
      };

      es.onerror = () => {
        es.close();
        eventSourceRef.current = null;
        if (cancelled) return;
        reconnectTimeoutRef.current = setTimeout(connect, RECONNECT_DELAY_MS);
      };
    };

    connect();

    return () => {
      cancelled = true;
      closeConnection();
    };
  }, [requestId, closeConnection]);

  // Backwards-compatible API for callers that previously triggered polling
  // explicitly. The EventSource is now driven by the active inventory request
  // ID in the store, so these are no-ops; kept to avoid touching call sites.
  const startPolling = useCallback(() => {}, []);
  const stopPolling = closeConnection;

  return { startPolling, stopPolling };
};
