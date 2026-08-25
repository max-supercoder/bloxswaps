import type { JwtPayload } from "@bloxswaps/common";
import type { Prisma, User } from "@bloxswaps/database";
import type { CHALLENGE_BOT_SELECT } from "./auth.constants";

// Carries the cookie its friendship calls are made with, so it never leaves the auth service
export type ChallengeBot = Prisma.BotGetPayload<{
  select: typeof CHALLENGE_BOT_SELECT;
}>;

// The refresh token becomes an httpOnly cookie; only the access token reaches the response body
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

// JWT Payload if the endpoint is public - may or may not have user information
export type OptionalJwtPayload = JwtPayload | undefined;

export type AuthenticatedUser = Pick<
  User,
  "id" | "robloxDisplayName" | "robloxUsername" | "avatarUrl" | "roles"
>;
