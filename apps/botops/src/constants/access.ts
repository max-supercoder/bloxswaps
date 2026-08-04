import type { OperatorRole } from "@botops/src/types/connection";

// Who holds which role is managed in Identity Center, not here — this only names the two groups.
// Add or remove people in AWS; nothing in the console changes.
export const ROLE_BY_IDENTITY_CENTER_GROUP: Record<string, OperatorRole> = {
  Administrators: "admin",
  Engineers: "moderator",
};

// Which claim carries the groups depends on how Cognito maps the SAML attribute, so the first
// one present wins rather than pinning a shape we cannot verify until a real token arrives.
export const GROUP_CLAIM_NAMES = ["cognito:groups", "custom:groups", "groups"];
