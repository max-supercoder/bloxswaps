import type { Request } from "express";
import type { Session, SessionData } from "express-session";

export type PartialSession = Request["session"];

export type AuthenticatedSession = Session & SessionData;
