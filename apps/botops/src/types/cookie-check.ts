import type { JoinProbe } from "@bloxswaps/roblox";

// What a live call through the proxy could prove about a cookie — never a guess from its shape
export interface CookieCheck {
  state: "valid" | "wrong-account" | "rejected" | "unknown";
  robloxUserId: number | null;
  robloxUsername: string | null;
  // Always present: an operator reading "rejected" needs to see whether Roblox said 401 or 403
  status: number | null;
  // Roblox's own words, not ours, so nothing is lost in translation
  message: string | null;
  // Absent when the cookie could not authenticate at all — there is nothing to join with
  join: JoinProbe | null;
}
