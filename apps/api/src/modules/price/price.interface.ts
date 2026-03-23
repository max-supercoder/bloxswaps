import { ItemRarity, Price } from "@bloxswaps/database";

export type Prices = Pick<Price, "buyPrice" | "sellPrice" | "marketPrice">;

export interface ScrapedPrice {
  displayName?: string;
  type?: string;
  marketPrice?: number;
  year?: number;
  rarity?: ItemRarity;
  demand?: number;
  chroma: boolean;
}
