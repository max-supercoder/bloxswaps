import type { AuditEntry } from "./audit-entry";
import type { OperatorRole } from "./connection";

// Who Cloudflare Access says is driving the console. The email is the audit log's "who", so it is
// the same field — there is no email column on User to derive it from.
export interface Operator {
  email: AuditEntry["actorEmail"];
  role: OperatorRole;
  // True only for the local development sign-in, which a production build cannot reach. The sidebar
  // footer renders it so a screenshot of a local console is never mistaken for the real one.
  local: boolean;
}
