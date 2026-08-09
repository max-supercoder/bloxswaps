import type {
  Bot,
  BotTrade,
  ItemDetails,
  Trade,
  TradeItem,
  TradeRole,
  TradeStatus,
  User,
} from "@bloxswaps/database";

// Decimal columns cross the wire as strings — a float would round a 1000,2 coin value
export interface LiveTradeItem {
  itemDetailsId: ItemDetails["id"];
  name: ItemDetails["inGameName"];
  image: ItemDetails["image"];
  quantity: TradeItem["quantity"];
  tradeRole: TradeRole;
  unitPrice: string;
}

// A sibling leg, so an operator can see which bot the trade is waiting on
export interface LiveTradeLeg {
  botTradeId: BotTrade["id"];
  botId: Bot["id"];
  botName: Bot["name"];
  status: BotTrade["status"];
  executionOrder: BotTrade["executionOrder"];
  isDeposit: boolean;
  isThisBot: boolean;
}

export interface LiveTrade {
  tradeId: Trade["id"];
  botTradeId: BotTrade["id"];
  status: TradeStatus;
  robloxUserId: User["robloxUserId"];
  robloxUsername: User["robloxUsername"];
  isAdmin: boolean;
  createdAt: number;
  executionOrder: BotTrade["executionOrder"];
  isDeposit: boolean;
  userItemsValue: string;
  appItemsValue: string;
  netValue: string;
  // What the user hands this bot, and what this bot hands back — this leg only
  userItems: LiveTradeItem[];
  appItems: LiveTradeItem[];
  legs: LiveTradeLeg[];
}
