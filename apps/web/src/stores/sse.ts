import { create } from "zustand";

const RECONNECT_DELAY_MS = 3000;
const MAX_RECONNECT_ATTEMPTS = 3;

export type SseStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface SseConnectionConfig<T = unknown> {
  url: string;
  withCredentials?: boolean;
  events?: readonly string[];
  onPayload: (payload: T) => void;
  onClose?: () => void;
}

interface SseConnection {
  eventSource: EventSource | null;
  reconnectTimeout: ReturnType<typeof setTimeout> | null;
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

    es.onopen = () => {
      conn.reconnectTimeout = null;
      conn.reconnectAttempts = 0;
      setStatus(key, "open");
    };

    const parse = (data: string, type?: string) => {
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

    es.onerror = () => {
      conn.config.onClose?.();
      es.close();
      conn.eventSource = null;
      if (conn.closed) return;
      conn.reconnectAttempts += 1;
      if (conn.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        console.warn(
          `SSE ${key} gave up after ${conn.reconnectAttempts} reconnect attempts`,
        );
        setStatus(key, "closed");
        return;
      }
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
      get().disconnect(key);
      connections.set(key, {
        eventSource: null,
        reconnectTimeout: null,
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
