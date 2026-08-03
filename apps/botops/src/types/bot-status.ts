// `auth` has no guard in deriveBotStatus — nothing records a rejected cookie; it exists for its label
export type BotStatus =
  | "live"
  | "drift"
  | "idle"
  | "captcha"
  | "auth"
  | "down"
  | "drain"
  | "unknown";

export type HostStatus = Extract<
  BotStatus,
  "live" | "drift" | "down" | "unknown"
>;
