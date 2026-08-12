export interface RobloxClientConfig {
  proxyUrl: string;
  proxyKey: string;
}

export interface AuthenticatedUser {
  id: number;
  name: string;
  displayName: string;
}

export interface UserInfo {
  id: number;
  name: string;
  displayName: string;
  isBanned: boolean;
}

export interface Friend {
  id: number;
  name: string;
  displayName: string;
}

/** A pending received friend request. `id` is the sender, the same value as friendRequest.senderId. */
export interface PendingFriendRequest {
  id: number;
  friendRequest: {
    sentAt: string;
    senderId: number;
  };
}

// Roblox presence.roblox.com userPresenceType values.
export const PRESENCE_TYPE = {
  Offline: 0,
  Online: 1,
  InGame: 2,
  InStudio: 3,
  Invisible: 4,
} as const;
export type PresenceType = (typeof PRESENCE_TYPE)[keyof typeof PRESENCE_TYPE];

export interface UserPresence {
  userPresenceType: PresenceType;
  // lastLocation/placeId/universeId are only populated for an authenticated (cookie) request.
  lastLocation: string | null;
  placeId: number | null;
  rootPlaceId: number | null;
  gameId: string | null;
  universeId: number | null;
  userId: number;
}

export interface PrivateServerPlayer {
  id: number;
  name: string;
  displayName: string;
}

export interface PrivateServer {
  id: string;
  vipServerId: number;
  name: string;
  owner?: PrivateServerPlayer;
  players: PrivateServerPlayer[];
  maxPlayers: number;
  playing: number;
}

export interface RootPlace {
  id: number;
  name: string;
}

export interface VipServerGame {
  id: number;
  name: string;
  rootPlace: RootPlace;
}

export interface VipServerSubscriptionMetadata {
  privateServerSubscriptionTags: string[];
}

export interface VipServerSubscription {
  active: boolean;
  expired: boolean;
  expirationDate: string;
  price: number;
  canRenew: boolean;
  hasInsufficientFunds: boolean;
  hasRecurringProfile: boolean;
  hasPriceChanged: boolean;
  // 64-bit id — exceeds Number.MAX_SAFE_INTEGER, so JSON.parse renders it precision-lossy
  purchaseScheduleId: number;
  totalDiscountAmountInRobux: number | null;
  metadata: VipServerSubscriptionMetadata;
}

export interface VipServerPermissions {
  clanAllowed: boolean;
  enemyClanId: number | null;
  friendsAllowed: boolean;
  // Allowed players — empty in the sample, so the element shape is inferred as the standard player object
  users: PrivateServerPlayer[];
}

export interface VipServerVoiceSettings {
  enabled: boolean;
}

export interface VipServer {
  id: number;
  name: string;
  game: VipServerGame;
  joinCode: string;
  active: boolean;
  subscription: VipServerSubscription;
  permissions: VipServerPermissions;
  voiceSettings: VipServerVoiceSettings;
  link: string;
}

// friends.roblox.com friendship status between the authenticated user and `id`.
export type FriendshipStatus =
  | "NotFriends"
  | "Friends"
  | "RequestSent"
  | "RequestReceived";

export interface FriendStatus {
  id: number;
  status: FriendshipStatus;
}

export type FriendRequestEvents = {
  friendRequest: (userId: number) => void;
  connect: () => void;
  error: (err: Error) => void;
  closed: () => void;
};

/**
 * What a join attempt proved about a cookie. `captcha` is the only state a solver can clear —
 * `failed` is the account being refused for some other reason and solving will not help.
 */
export interface JoinProbe {
  state: "clean" | "captcha" | "failed";
  // Null when the call never got an answer — a transport failure has no HTTP status to report
  status: number | null;
  // Roblox's own words where it gave any, so an operator is not left reading a bare status code
  message: string | null;
}
