import { create } from "zustand";

const RECONNECT_DELAY_MS = 3000;

export type SseStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface SseConnectionConfig<T = unknown> {
  url: string;
  withCredentials?: boolean;
  // Receives the parsed event payload (the serialized DTO from the server).
  onPayload: (payload: T) => void;
  // Called before each reconnect and on disconnect — lets a consumer flush
  // any buffered work (e.g. batched item updates) before the socket drops.
  onClose?: () => void;
}

interface SseConnection {
  eventSource: EventSource | null;
  reconnectTimeout: ReturnType<typeof setTimeout> | null;
  config: SseConnectionConfig;
  closed: boolean;
}

// Connection internals live outside React state — mutating EventSource handles
// and reconnect timers must never trigger re-renders. Only `statuses` is
// reactive, so UI can surface "reconnecting…" without owning the socket.
const connections = new Map<string, SseConnection>();

interface SseState {
  statuses: Record<string, SseStatus>;
}

interface SseActions {
  connect: <T>(key: string, config: SseConnectionConfig<T>) => void;
  disconnect: (key: string) => void;
}

export const useSseStore = create<SseState & SseActions>((set, get) => {
  const setStatus = (key: string, status: SseStatus) => {
    set((state) => ({ statuses: { ...state.statuses, [key]: status } }));
  };

  const openSocket = (key: string) => {
    const conn = connections.get(key);
    if (!conn || conn.closed) return;

    const es = new EventSource(conn.config.url, {
      withCredentials: conn.config.withCredentials ?? false,
    });
    conn.eventSource = es;

    es.onopen = () => setStatus(key, "open");

    // Server replays current state on connect, then streams every mutation as
    // a fresh snapshot. Keepalive pings are sent as a named "ping" event, which
    // EventSource routes away from onmessage — so only real payloads land here.
    es.onmessage = (event) => {
      try {
        conn.config.onPayload(JSON.parse(event.data));
      } catch (error) {
        console.error(`Failed to parse SSE message for ${key}:`, error);
      }
    };

    es.onerror = () => {
      conn.config.onClose?.();
      es.close();
      conn.eventSource = null;
      if (conn.closed) return;
      setStatus(key, "reconnecting");
      conn.reconnectTimeout = setTimeout(
        () => openSocket(key),
        RECONNECT_DELAY_MS,
      );
    };
  };

  return {
    statuses: {},

    connect: (key, config) => {
      // Replace any existing connection on the same key.
      get().disconnect(key);
      connections.set(key, {
        eventSource: null,
        reconnectTimeout: null,
        // Erase the payload generic for heterogeneous storage; openSocket
        // hands onPayload the parsed JSON (unknown).
        config: config as SseConnectionConfig,
        closed: false,
      });
      setStatus(key, "connecting");
      openSocket(key);
    },

    disconnect: (key) => {
      const conn = connections.get(key);
      if (!conn) return;
      conn.closed = true;
      conn.config.onClose?.();
      conn.eventSource?.close();
      if (conn.reconnectTimeout) clearTimeout(conn.reconnectTimeout);
      connections.delete(key);
      set((state) => {
        const { [key]: _removed, ...rest } = state.statuses;
        return { statuses: rest };
      });
    },
  };
});

export const useSseStatus = (key: string) =>
  useSseStore((state) => state.statuses[key] ?? "closed");
