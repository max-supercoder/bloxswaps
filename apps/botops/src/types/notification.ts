import type { Operator } from "./operator";

// What the browser hands over from PushSubscription.toJSON() — the endpoint plus the two keys the
// push service encrypts for. Structural on purpose: the client posts it back verbatim.
export interface PushSubscriptionJson {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

// One row of the subscriptions hash: a single browser on a single device, not an operator
export interface StoredPushSubscription {
  subscription: PushSubscriptionJson;
  email: Operator["email"];
  createdAt: number;
}

// Exactly what public/sw.js reads out of the push event
export interface PushPayload {
  title: string;
  body: string;
  // The tray replaces a notification with the same tag rather than stacking a second banner
  tag: string;
  // Where a click lands; the worker focuses an open console tab before it opens a new one
  url: string;
}

// The first segment of the claim key `botops:push:sent:<kind>:<id>`, and its cooldown window
export type AlertKind = "bot" | "cookie" | "host";

export interface PushKeyPayload {
  // Null when WEB_PUSH_PUBLIC_KEY is unset — the console runs, it just cannot arm a browser
  publicKey: string | null;
}

export interface PushSubscriptionPayload {
  email: StoredPushSubscription["email"];
  createdAt: StoredPushSubscription["createdAt"];
}
