export interface AuthUser {
  id: string;
  robloxUsername: string;
  robloxDisplayName: string;
  robloxUserId: string;
  roles: string[];
  avatar?: string;
  appliedCode?: string | null;
}
