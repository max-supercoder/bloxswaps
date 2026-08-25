import type { User } from "@bloxswaps/database";

export interface JwtClaims {
  sub: User["id"];
  robloxUserId: User["robloxUserId"];
  robloxUsername: User["robloxUsername"];
  robloxDisplayName: User["robloxDisplayName"];
  avatarUrl: User["avatarUrl"];
  roles: User["roles"];
}

// Payload after signing, our claims plus those added by jwt module
export type JwtPayload = JwtClaims & { iat: number; exp: number };
