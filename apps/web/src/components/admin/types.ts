// Tab types for main categories
export enum MainTab {
  TRADES = 'trades',
  USERS = 'users',
  SYSTEM = 'system',
}

// Subtab types for each main tab
export enum TradeTab {
  RECENT = 'recent-trades',
  USER = 'user-trades',
}

export enum UserTab {
  FIND = 'find-user',
  BALANCE = 'balance-management',
}

export enum SystemTab {
  BOT = 'bot-management',
}

// Loading state type
export interface LoadingState {
  recentTrades: boolean;
  findUser: boolean;
  userTrades: boolean;
  addBalance: boolean;
  subtractBalance: boolean;
  toggleTrading: boolean;
  restartBot: boolean;
}
