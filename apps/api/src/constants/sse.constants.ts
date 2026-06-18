import { MessageEvent } from "@nestjs/common";
import { interval, map, type Observable } from "rxjs";

// Ping interval well under AWS ALB's 60s idle timeout so SSE connections
// aren't dropped during long-running scans.
export const SSE_KEEPALIVE_INTERVAL_MS = 25_000;

// Named "ping" event carrying a marker payload so clients can listen for it to
// keep a staleness watchdog alive — an empty-data event is never dispatched.
export interface SsePingEvent extends MessageEvent {
  type: "ping";
  data: "ping";
}

// Shared keepalive stream — merge into any @Sse observable.
export const sseKeepalive$: Observable<SsePingEvent> = interval(
  SSE_KEEPALIVE_INTERVAL_MS,
).pipe(map((): SsePingEvent => ({ type: "ping", data: "ping" })));
