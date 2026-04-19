import type { ItemDetails, Price } from "@bloxswaps/database";

export interface HomePageStats {
  totalUsers: number;
  totalCompletedTrades: number;
}

export interface TrendingItem {
  id: ItemDetails["id"];
  displayName: ItemDetails["displayName"];
  image: ItemDetails["image"];
  currentPrice: Price | undefined;
  volume: number;
}

export interface PriceHistoryEntry {
  timestamp: Price["createdAt"];
  marketPrice: Price["marketPrice"];
  buyPrice: Price["buyPrice"];
  sellPrice: Price["sellPrice"];
  demand: Price["demand"];
}

export interface TradeVolumeEntry {
  date: Date;
  buys: number;
  sells: number;
}
