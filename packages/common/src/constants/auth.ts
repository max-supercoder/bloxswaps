// Name of the httpOnly cookie carrying the refresh token. Shared because the API sets it and the
// web middleware and server actions read it to tell whether a visitor has a session at all.
export const REFRESH_TOKEN_COOKIE_KEY = "linterview.rt";

// How the user proves they own the account: a passphrase in their bio, or friend requests to our bots.
export const LoginMethod = {
  Passphrase: "passphrase",
  FriendRequest: "friendRequest",
} as const;

export type LoginMethod = (typeof LoginMethod)[keyof typeof LoginMethod];
