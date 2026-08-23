import type { User } from "@bloxswaps/database";

// What an access token carries. Shared because the API signs it and the web client decodes it -
// a field added on one side only would go missing at runtime with nothing to catch it.
export interface JwtPayload {
  sub: User["id"];
  robloxUserId: User["robloxUserId"];
  robloxUsername: User["robloxUsername"];
  robloxDisplayName: User["robloxDisplayName"];
  avatarUrl: User["avatarUrl"];
  roles: User["roles"];
  iat: number;
  exp: number;
}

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
