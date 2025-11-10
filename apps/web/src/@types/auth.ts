import { Decimal } from "decimal.js";

export interface AuthUser {
  id: string;
  robloxUsername: string;
  robloxDisplayName: string;
  robloxUserId: string;
  roles: string[];
  siteBalance: Decimal;
  avatar?: string;
  appliedCode?: string | null;
}
