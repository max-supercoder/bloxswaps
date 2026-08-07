import type { Role } from "@bloxswaps/database";

export type ConnectionState = "live" | "paused" | "reconnecting" | "expired";

// Only the roles that carry bot access: EDITOR is CMS-only, and no Identity Center group maps to
// it, so admitting it here would assert an operator level that can never exist in this console.
// Still picked out of Prisma's Role so renaming one breaks loudly rather than silently.
// "none" has no Prisma equivalent — AWS signed them in but they are in neither operators group
export type OperatorRole =
  | Lowercase<Extract<Role, "ADMIN" | "MODERATOR">>
  | "none";
