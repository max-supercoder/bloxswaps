// Derived from the read model, never stored — Bot has no status column. `unknown` is not an eighth
// failure mode: it means the input the other statuses turn on has no producer, so saying anything
// else would be a guess dressed as a measurement.
export type BotStatus =
  | "live"
  | "drift"
  | "idle"
  | "captcha"
  | "auth"
  | "down"
  | "drain"
  | "unknown";
