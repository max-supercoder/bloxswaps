import { z } from 'zod';

// Base dictionary schema for item details - reused across different schemas
const ItemDetailsDictBase = z.object({
  displayName: z.string().optional(),
  category: z.string(),
  quantity: z.number().int().min(0),
  rarity: z.string().optional(),
  assetId: z.string().optional(),
  totalQuantity: z.number().int().min(0).optional()
});

// Item details as dictionary (key is inGameName)
export const ItemDetailsDictSchema = z.record(
  z.string(), // inGameName as key
  ItemDetailsDictBase
);

// Updated UserInventorySchema to use the same dictionary base
export const UserInventorySchema = z.object({
  userId: z.string(),
  inventory: z.record(z.string(), ItemDetailsDictBase)
});

// Update the BotInventorySchema to match the actual data structure
export const BotInventorySchema = z.object({
  inventory: z.record(z.string(), z.object({
    category: z.string(),
    quantity: z.number().int().min(0)
  })),
  id: z.string(),
  name: z.string(),
  type: z.string().optional(),
  game: z.string().optional()
});

