import type { Bot, User } from "@bloxswaps/database";
import type { JoinProbe } from "@bloxswaps/roblox";

/**
 * What a pasted cookie resolves to before any bot exists for it. There is no bot id to compare
 * against yet, so "wrong-account" is not a state this can be in — only whether Roblox owned it.
 */
export interface CookiePreview {
  state: "valid" | "rejected" | "unknown";
  // Roblox answers with a number; Bot.id is the same value as a String column
  robloxUserId: number | null;
  robloxUsername: Bot["name"] | null;
  status: number | null;
  message: string | null;
  // Set when this account is already a bot — creating it again is a 409, so say so before submitting
  existingBotId: Bot["id"] | null;
}

// What a live call through the proxy could prove about a cookie — never a guess from its shape
export interface CookieCheck {
  state: "valid" | "wrong-account" | "rejected" | "unknown";
  // Roblox answers with a number, while User.robloxUserId is a String column
  robloxUserId: number | null;
  robloxUsername: User["robloxUsername"] | null;
  // Always present: an operator reading "rejected" needs to see whether Roblox said 401 or 403
  status: number | null;
  // Roblox's own words, not ours, so nothing is lost in translation
  message: string | null;
  // Absent when the cookie could not authenticate at all — there is nothing to join with
  join: JoinProbe | null;
}
