import { PrismaClient } from "@bloxswaps/database";
import { env } from "@botops/env.mts";
import { RouteError } from "./errors";

// Read-only bootstrap until apps/api exposes the roster — deliberate deviation, see the README

// globalThis, or every hot reload leaks a connection pool
const globalForPrisma = globalThis as typeof globalThis & {
  botopsPrisma?: PrismaClient;
};

export const getPrisma = (): PrismaClient => {
  const url = env.DATABASE_URL;
  if (!url) {
    throw new RouteError(
      "DATABASE_URL is not set — the console reads the bot roster from Postgres",
      500,
    );
  }

  globalForPrisma.botopsPrisma ??= new PrismaClient({ datasourceUrl: url });
  return globalForPrisma.botopsPrisma;
};
