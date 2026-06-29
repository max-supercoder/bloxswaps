// Ping interval kept well under AWS ALB's 60s idle timeout so SSE connections aren't dropped.
export const SSE_KEEPALIVE_INTERVAL_MS = 25_000;

// SSE keepalive event name — emitted by the API, listened for by the web client.
export const SSE_PING_EVENT = "ping";
