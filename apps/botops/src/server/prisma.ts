import { PrismaClient } from "@bloxswaps/database";
import { env } from "@botops/env.mts";
import { RouteError } from "./errors";

// DELIBERATE DEVIATION from ARCHITECTURE.md, which says this console opens no Postgres connection
// because apps/api owns Prisma. The intended end state has not changed — a roster endpoint on
// apps/api that botops reads over HTTP, the same way it reads everything else. But nothing writes
// the Redis read model yet, and the cold half of the fleet (which bots exist, their host and adb
// port, how many cookies each holds, which leg each is running) exists only in Postgres. Reading it
// here directly is an approved bootstrap to get the console onto real data now, not an accident.
// Every query in fleet.ts is read-only; delete this file when the roster endpoint lands.

// Next re-evaluates server modules on every hot reload, so a plain module-level client would leak a
// connection pool per edit. The instance hangs off globalThis and outlives the module.
const globalForPrisma = globalThis as typeof globalThis & {
  botopsPrisma?: PrismaClient;
};

// Built on first use rather than at import: DATABASE_URL is optional in env.mts like every other
// value, so a route that never reads Postgres still works when it is unset, and the one that does
// gets a specific error instead of a boot failure.
export const getPrisma = () => {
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
