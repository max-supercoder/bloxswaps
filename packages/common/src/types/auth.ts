import type { User } from "@bloxswaps/database";

// The user cached beside a refresh token. Lets a session be read back without touching Postgres,
// which is what the old server-side session store did.
export type RefreshSession = Pick<
  User,
  | "id"
  | "robloxUserId"
  | "robloxUsername"
  | "robloxDisplayName"
  | "avatarUrl"
  | "roles"
>;
