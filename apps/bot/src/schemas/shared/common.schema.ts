import { ItemRarity } from "@bloxswaps/database";
import { z } from "zod";

export const ItemDetailsSchema = z.object({
  inGameName: z.string(),
  displayName: z.string(),
  rarity: z.nativeEnum(ItemRarity),
  type: z.string(),
  assetId: z.string(),
  year: z.number().int().optional(),
  chroma: z.boolean(),
  image: z.string(),
});

export const ItemSchema = z.object({
  quantity: z.number().int().min(0),
  type: z.string(),
  inGameName: z.string(),
});

export const ItemsMapSchema = z.array(ItemSchema);
