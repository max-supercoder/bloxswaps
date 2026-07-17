// SSE realtime data-event names the API streams and the web subscribes to.
// Keepalive "ping" frames are separate transport plumbing — see SSE_PING_EVENT.
export const REALTIME_EVENTS = [
  "trade",
  "inventory-request",
  "balance",
  "bot-lobby",
] as const;
