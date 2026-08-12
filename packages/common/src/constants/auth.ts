export const SESSION_COOKIE_NAME = "bloxswaps.sid";

// How the user proves they own the account: a passphrase in their bio, or friend requests to our bots.
export const LoginMethod = {
  Passphrase: "passphrase",
  FriendRequest: "friendRequest",
} as const;
export type LoginMethod = (typeof LoginMethod)[keyof typeof LoginMethod];
