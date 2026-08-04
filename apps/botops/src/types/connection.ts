import type { Role } from "@bloxswaps/database";

export type ConnectionState = "live" | "paused" | "reconnecting" | "expired";

// "none" has no Prisma equivalent — AWS signed them in but they are in neither operators group
export type OperatorRole = Lowercase<Role> | "none";
