import { create } from "zustand";

const RECONNECT_BASE_MS = 1000;
// Backoff ceiling — a persistently dead endpoint retries here, not in a tight loop.
const RECONNECT_MAX_MS = 30_000;
// Reconnect if no event (data or keepalive ping) arrives within this window —
// catches half-open sockets a proxy dropped without firing onerror. ~2.4× the
// server's 25s keepalive, so two missed pings trip it.
const STALE_TIMEOUT_MS = 60_000;

export type SseStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface SseConnectionConfig<T = unknown> {
  url: string;
  withCredentials?: boolean;
  events?: readonly string[];
  // Enable the staleness watchdog — only for streams the server keeps alive with "ping" events.
  heartbeat?: boolean;
  onPayload: (payload: T) => void;
  onClose?: () => void;
}

interface SseConnection {
  eventSource: EventSource | null;
  reconnectTimeout: ReturnType<typeof setTimeout> | null;
  heartbeatTimeout: ReturnType<typeof setTimeout> | null;
  reconnectAttempts: number;
  config: SseConnectionConfig;
  closed: boolean;
}

const connections = new Map<string, SseConnection>();

interface SseState {
  statuses: Record<string, SseStatus>;
}

interface SseActions {
  connect: <T>(key: string, config: SseConnectionConfig<T>) => void;
  disconnect: (key: string) => void;
}

// Exponential backoff with jitter so a recovered server isn't hit by every client at once.
const reconnectDelay = (attempt: number) => {
  const ceiling = Math.min(RECONNECT_BASE_MS * 2 ** attempt, RECONNECT_MAX_MS);
  return ceiling / 2 + Math.random() * (ceiling / 2);
};

export const useSseStore = create<SseState & SseActions>((set, get) => {
  const setStatus = (key: string, status: SseStatus) => {
    set((state) => ({ statuses: { ...state.statuses, [key]: status } }));
  };

  const reconnect = (key: string) => {
    const conn = connections.get(key);
    if (!conn) return;
    conn.config.onClose?.();
    conn.eventSource?.close();
    conn.eventSource = null;
    if (conn.heartbeatTimeout) {
      clearTimeout(conn.heartbeatTimeout);
      conn.heartbeatTimeout = null;
    }
    if (conn.closed) return;
    setStatus(key, "reconnecting");
    conn.reconnectTimeout = setTimeout(
      () => openSocket(key),
      reconnectDelay(conn.reconnectAttempts),
    );
    conn.reconnectAttempts += 1;
  };

  const openSocket = (key: string) => {
    const conn = connections.get(key);
    if (!conn || conn.closed) return;

    const es = new EventSource(conn.config.url, {
      withCredentials: conn.config.withCredentials ?? false,
    });
    conn.eventSource = es;

    const bumpHeartbeat = () => {
      if (!conn.config.heartbeat) return;
      if (conn.heartbeatTimeout) clearTimeout(conn.heartbeatTimeout);
      conn.heartbeatTimeout = setTimeout(
        () => reconnect(key),
        STALE_TIMEOUT_MS,
      );
    };

    es.onopen = () => {
      conn.reconnectTimeout = null;
      conn.reconnectAttempts = 0;
      setStatus(key, "open");
      bumpHeartbeat();
    };

    const parse = (data: string, type?: string) => {
      bumpHeartbeat();
      try {
        const parsed = JSON.parse(data);
        conn.config.onPayload(type ? { type, data: parsed } : parsed);
      } catch (error) {
        console.error(`Failed to parse SSE message for ${key}:`, error);
      }
    };

    if (conn.config.events) {
      for (const name of conn.config.events) {
        es.addEventListener(name, (event) => parse(event.data, name));
      }
    } else {
      es.onmessage = (event) => parse(event.data);
    }
    // Keepalive pings exist only to reset the watchdog — never routed to onPayload.
    es.addEventListener("ping", bumpHeartbeat);

    es.onerror = () => reconnect(key);
  };

  return {
    statuses: {},

    connect: (key, config) => {
      get().disconnect(key);
      connections.set(key, {
        eventSource: null,
        reconnectTimeout: null,
        heartbeatTimeout: null,
        reconnectAttempts: 0,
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
      conn.reconnectAttempts = 0;
      conn.config.onClose?.();
      conn.eventSource?.close();
      if (conn.reconnectTimeout) clearTimeout(conn.reconnectTimeout);
      if (conn.heartbeatTimeout) clearTimeout(conn.heartbeatTimeout);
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
