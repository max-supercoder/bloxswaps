import { SSE_KEEPALIVE_INTERVAL_MS, SSE_PING_EVENT } from "@bloxswaps/common";
import { MessageEvent } from "@nestjs/common";
import { interval, map, type Observable } from "rxjs";

// Named "ping" event carrying a marker payload so clients can listen for it to
// keep a staleness watchdog alive — an empty-data event is never dispatched.
export interface SsePingEvent extends MessageEvent {
  type: typeof SSE_PING_EVENT;
  data: typeof SSE_PING_EVENT;
}

// Shared keepalive stream — merge into any @Sse observable.
export const sseKeepalive$: Observable<SsePingEvent> = interval(
  SSE_KEEPALIVE_INTERVAL_MS,
).pipe(
  map((): SsePingEvent => ({ type: SSE_PING_EVENT, data: SSE_PING_EVENT })),
);
