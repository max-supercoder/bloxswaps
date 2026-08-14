import type { Prisma } from "@bloxswaps/database";
import type { CHALLENGE_BOT_SELECT } from "./auth.constants";

// Carries the cookie its friendship calls are made with, so it never leaves the auth service
export type ChallengeBot = Prisma.BotGetPayload<{
  select: typeof CHALLENGE_BOT_SELECT;
}>;

// What access token JWTs contain
export interface JwtPayload {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

// JWT Payload if the endpoint is public - may or may not have user information
export type OptionalJwtPayload = JwtPayload | undefined;
