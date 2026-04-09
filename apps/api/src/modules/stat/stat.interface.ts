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
