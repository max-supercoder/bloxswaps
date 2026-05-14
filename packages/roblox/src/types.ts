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

export interface VipServerSubscription {
  active: boolean;
  expired: boolean;
  expirationDate: string;
  price: number;
  canRenew: boolean;
  hasInsufficientFunds: boolean;
  hasRecurringProfile: boolean;
  hasPriceChanged: boolean;
}

export interface VipServer {
  id: number;
  name: string;
  joinCode: string;
  active: boolean;
  subscription: VipServerSubscription;
  link: string;
}

export type FriendRequestEvents = {
  friendRequest: (userId: number) => void;
  connect: () => void;
  error: (err: Error) => void;
  closed: () => void;
};
