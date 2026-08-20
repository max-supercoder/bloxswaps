export type LoginStep =
  | "username"
  | "confirm-identity"
  | "method"
  | "passphrase"
  | "friend-requests";

// Whether a challenge bot has seen the request yet. "idle" is before any verify attempt answered.
export type RequestState = "idle" | "received" | "missing";

export interface UserIdentity {
  username: string;
  displayName?: string;
  avatarUrl?: string;
  userId?: string;
  isImpersonator?: boolean;
}
