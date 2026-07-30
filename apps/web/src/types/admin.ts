import type { User } from "@bloxswaps/database";

export interface AdminSearchResultRobloxUser {
  // Derived so it is provably the same type the admin routes take. The other fields describe a
  // Roblox search hit for an account that may have no User row, so they are not derived.
  robloxUserId: User["robloxUserId"];
  username: string;
  displayName: string;
  avatarUrl: string;
}
