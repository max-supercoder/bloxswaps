import type { OperatorRole } from "./connection";

// From the access proxy — there is no email column on User to derive it from
export interface Operator {
  email: string;
  role: OperatorRole;
  // Local development sign-in only — rendered so a local screenshot is never mistaken for prod
  local: boolean;
}
