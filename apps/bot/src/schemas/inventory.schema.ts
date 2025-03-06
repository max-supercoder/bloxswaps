import { z } from 'zod';
import { ItemCategory } from '@prisma/client';
import { BaseItemSchema, CategoryInventoryMapSchema } from './common.schema.js';

export const UserInventorySchema = z.object({
  userId: z.string(),
  inventory: CategoryInventoryMapSchema
});

// This schema should match the BotInventoryItem and BotInventory interfaces in structure.types.ts
const BotInventoryItemSchema = z.object({
  inGameName: z.string(),
  category: z.nativeEnum(ItemCategory),
  rarity: z.string(),
  quantity: z.number().int().min(0)
});

export const BotInventorySchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  game: z.string(),
  inventory: z.array(BotInventoryItemSchema)
});

export const ItemDetailsArraySchema = z.array(BaseItemSchema);
