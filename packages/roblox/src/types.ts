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

export type FriendRequestEvents = {
  friendRequest: (userId: number) => void;
  connect: () => void;
  error: (err: Error) => void;
  closed: () => void;
};
