// Derived from the read model, never stored — Bot has no status column. `unknown` is not an eighth
// failure mode: it means the bot published nothing, or published without the game session the other
// statuses turn on, so saying anything else would be a guess dressed as a measurement.
//
// `auth` is unreachable. Nothing on the platform records whether Roblox rejected a bot's cookie, so
// deriveBotStatus has no guard for it — it stays here for the label, chip and colour that name it.
export type BotStatus =
  | "live"
  | "drift"
  | "idle"
  | "captcha"
  | "auth"
  | "down"
  | "drain"
  | "unknown";
