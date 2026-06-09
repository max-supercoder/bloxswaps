import { MessageEvent } from "@nestjs/common";
import { interval, map, type Observable } from "rxjs";

// Ping interval well under AWS ALB's 60s idle timeout so SSE connections
// aren't dropped during long-running scans.
export const SSE_KEEPALIVE_INTERVAL_MS = 25_000;

// A named "ping" SSE event. EventSource dispatches named events to their own
// listeners, so a client that only handles onmessage never sees keepalives —
// no payload inspection needed to filter them out.
export interface SsePingEvent extends MessageEvent {
  type: "ping";
  data: "";
}

// Shared keepalive stream — merge into any @Sse observable.
export const sseKeepalive$: Observable<SsePingEvent> = interval(
  SSE_KEEPALIVE_INTERVAL_MS,
).pipe(map((): SsePingEvent => ({ type: "ping", data: "" })));
