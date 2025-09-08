import { Decimal } from 'decimal.js';

export interface InitialAuthUser {
  id: string;
  robloxUsername: string;
  robloxDisplayName: string;
  robloxUserId: string;
  roles: string[];
  siteBalance: Decimal;
  avatar?: string;
  appliedCode?: string | null;
}
