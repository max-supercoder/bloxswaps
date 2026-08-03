import type { AuditEntry } from "./audit-entry";
import type { OperatorRole } from "./connection";

// The email is the audit log's "who" — there is no email column on User to derive it from
export interface Operator {
  email: AuditEntry["actorEmail"];
  role: OperatorRole;
  // Local development sign-in only — rendered so a local screenshot is never mistaken for prod
  local: boolean;
}
