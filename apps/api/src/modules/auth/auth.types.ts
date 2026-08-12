import type { Prisma } from "@bloxswaps/database";
import type { Request } from "express";
import type { Session, SessionData } from "express-session";
import type { CHALLENGE_BOT_SELECT } from "./auth.constants";

// Carries the cookie its friendship calls are made with, so it never leaves the auth service
export type ChallengeBot = Prisma.BotGetPayload<{
  select: typeof CHALLENGE_BOT_SELECT;
}>;

export type PartialSession = Request["session"];

export type AuthenticatedSession = Session & SessionData;
