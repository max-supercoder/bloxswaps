import type { OperatorRole } from "@botops/src/types/connection";

// Who holds which role is managed in Identity Center, not here — this only names the two groups
export const ROLE_BY_IDENTITY_CENTER_GROUP: Record<string, OperatorRole> = {
  Administrators: "admin",
  Engineers: "moderator",
};
