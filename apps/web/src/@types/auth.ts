import type { User } from "@bloxswaps/database";

export interface AuthUser extends Partial<User> {
  appliedCode?: string;
}
