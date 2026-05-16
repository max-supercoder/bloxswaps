// Ping interval well under AWS ALB's 60s idle timeout so SSE connections
// aren't dropped during long-running scans. Emitted as a typed event so
// EventSource doesn't surface them to the client's onmessage handler.
export const SSE_KEEPALIVE_INTERVAL_MS = 25_000;
