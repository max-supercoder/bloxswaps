import type { Role } from "@bloxswaps/database";

export type ConnectionState = "live" | "paused" | "reconnecting" | "expired";

// "none" has no Prisma equivalent — Cloudflare Access let them in but they have no User record
export type OperatorRole = Lowercase<Role> | "none";
