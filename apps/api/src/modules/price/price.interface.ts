import { ItemRarity } from "@bloxswaps/database";

export interface ScrapedPrice {
  displayName?: string;
  type?: string;
  marketPrice?: number;
  year?: number;
  rarity?: ItemRarity;
  demand?: number;
  chroma: boolean;
}
