// What a live call through the proxy could prove about a cookie — never a guess from its shape
export interface CookieCheck {
  state: "valid" | "wrong-account" | "rejected" | "unknown";
  robloxUserId: number | null;
  robloxUsername: string | null;
  // Set only on `unknown`, to say why the check could not decide
  detail?: string;
}
