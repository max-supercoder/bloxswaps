import { SSE_KEEPALIVE_INTERVAL_MS, SSE_PING_EVENT } from "@bloxswaps/common";
import { create } from "zustand";
import { refreshAccessToken } from "../lib/api/instance";
import { createSseParser, type SseRecord } from "../utils/sse-parser";
import { useTokenStore } from "./token";

const RECONNECT_BASE_MS = 1000;
// Backoff ceiling — a persistently dead endpoint retries here, not in a tight loop.
const RECONNECT_MAX_MS = 30_000;
// Reconnect after two missed keepalive pings plus a margin.
const STALE_TIMEOUT_MS = SSE_KEEPALIVE_INTERVAL_MS * 2 + 10_000;

export type SseStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface SseConnectionConfig<T = unknown> {
  url: string;
  // Send the bearer token. EventSource could only send cookies; fetch can send a header.
  auth?: boolean;
  events?: readonly string[];
  // Enable the staleness watchdog — only for streams the server keeps alive with "ping" events.
  heartbeat?: boolean;
  onPayload: (payload: T) => void;
  onClose?: () => void;
}

interface SseConnection {
  abort: AbortController | null;
  reconnectTimeout: ReturnType<typeof setTimeout> | null;
  heartbeatTimeout: ReturnType<typeof setTimeout> | null;
  reconnectAttempts: number;
  // A 401 buys one immediate refresh-and-retry; a second falls through to backoff.
  refreshed: boolean;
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

  const teardown = (conn: SseConnection) => {
    conn.abort?.abort();
    conn.abort = null;
    if (conn.heartbeatTimeout) {
      clearTimeout(conn.heartbeatTimeout);
      conn.heartbeatTimeout = null;
    }
  };

  const scheduleReconnect = (key: string, delayMs: number) => {
    const conn = connections.get(key);
    if (!conn) return;
    conn.config.onClose?.();
    teardown(conn);
    if (conn.closed) return;
    setStatus(key, "reconnecting");
    conn.reconnectTimeout = setTimeout(() => openStream(key), delayMs);
  };

  const reconnectAfterBackoff = (key: string) => {
    const conn = connections.get(key);
    if (!conn) return;
    const delayMs = reconnectDelay(conn.reconnectAttempts);
    conn.reconnectAttempts += 1;
    scheduleReconnect(key, delayMs);
  };

  const openStream = async (key: string) => {
    const conn = connections.get(key);
    if (!conn || conn.closed) return;

    const abort = new AbortController();
    conn.abort = abort;

    const bumpHeartbeat = () => {
      if (!conn.config.heartbeat) return;
      if (conn.heartbeatTimeout) clearTimeout(conn.heartbeatTimeout);
      conn.heartbeatTimeout = setTimeout(
        () => reconnectAfterBackoff(key),
        STALE_TIMEOUT_MS,
      );
    };

    const emit = (data: string, type?: string) => {
      bumpHeartbeat();
      try {
        const parsed = JSON.parse(data);
        conn.config.onPayload(type ? { type, data: parsed } : parsed);
      } catch (error) {
        console.error(`Failed to parse SSE message for ${key}:`, error);
      }
    };

    // Keepalive pings only reset the watchdog.
    const dispatch = ({ event, data }: SseRecord) => {
      if (event === SSE_PING_EVENT) return bumpHeartbeat();
      if (!data) return;

      // Mirrors EventSource: a stream listing events routes only those, an unnamed one takes
      // plain messages.
      if (conn.config.events) {
        if (event && conn.config.events.includes(event)) emit(data, event);
        return;
      }
      if (!event || event === "message") emit(data);
    };

    try {
      let accessToken = conn.config.auth
        ? useTokenStore.getState().accessToken
        : null;

      // Opened straight off a page load, the session is known but the token is not fetched yet.
      // Shares the single in-flight refresh, so this costs nothing when one is already running.
      if (conn.config.auth && !accessToken)
        accessToken = await refreshAccessToken().catch(() => null);

      const response = await fetch(conn.config.url, {
        headers: {
          Accept: "text/event-stream",
          ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        },
        credentials: "include",
        signal: abort.signal,
      });

      // An expired token is routine on a stream that outlives it — spend one refresh before
      // treating a 401 as a connection failure, and come straight back rather than backing off
      // from something we have already fixed.
      if (response.status === 401 && conn.config.auth && !conn.refreshed) {
        conn.refreshed = true;
        await refreshAccessToken();
        return scheduleReconnect(key, 0);
      }

      if (!response.ok || !response.body)
        throw new Error(`HTTP ${response.status}`);

      conn.reconnectTimeout = null;
      conn.reconnectAttempts = 0;
      conn.refreshed = false;
      setStatus(key, "open");
      bumpHeartbeat();

      const parse = createSseParser();
      const reader = response.body.getReader();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const record of parse(value)) dispatch(record);
      }

      // The server closed a stream that is supposed to stay open — reconnect.
      reconnectAfterBackoff(key);
    } catch (error) {
      // An abort is us calling disconnect, not a failure
      if (abort.signal.aborted) return;
      console.error(`SSE connection failed for ${key}:`, error);
      reconnectAfterBackoff(key);
    }
  };

  return {
    statuses: {},

    connect: (key, config) => {
      get().disconnect(key);
      connections.set(key, {
        abort: null,
        reconnectTimeout: null,
        heartbeatTimeout: null,
        reconnectAttempts: 0,
        refreshed: false,
        config: config as SseConnectionConfig,
        closed: false,
      });
      setStatus(key, "connecting");
      openStream(key);
    },

    disconnect: (key) => {
      const conn = connections.get(key);
      if (!conn) return;
      conn.closed = true;
      conn.reconnectAttempts = 0;
      conn.config.onClose?.();
      if (conn.reconnectTimeout) clearTimeout(conn.reconnectTimeout);
      teardown(conn);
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
