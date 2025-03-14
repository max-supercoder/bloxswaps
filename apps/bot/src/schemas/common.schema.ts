import { z } from 'zod';
import { ItemCategory } from '@bloxswaps/database';

// This schema should match the BaseItem interface in structure.types.ts
export const BaseItemSchema = z.object({
  inGameName: z.string(),
  displayName: z.string().optional(),
  category: z.nativeEnum(ItemCategory),
  quantity: z.number().int().min(0),
  rarity: z.string().optional(),
  assetId: z.string().optional(),
  totalQuantity: z.number().int().min(0).optional()
});

export const CategoryInventoryMapSchema = z.record(
  z.nativeEnum(ItemCategory),
  z.record(z.string(), z.number())
);

export const UserDetailsSchema = z.object({
  userId: z.string(),
  userName: z.string()
});

// This schema matches the ItemDetails interface in structure.types.ts
export const ItemDetailsSchema = z.object({
  id: z.string(),
  inGameName: z.string(),
  displayName: z.string().optional(),
  rarity: z.string().optional(),
  category: z.nativeEnum(ItemCategory),
  assetId: z.string(),
  totalQuantity: z.number().int().min(0),
  availableQuantity: z.number().int().min(0)
});

// This schema matches the BotInventoryData interface in structure.types.ts
export const BotInventoryDataSchema = z.object({
  id: z.number(),
  botId: z.string(),
  itemDetailsId: z.string(),
  quantity: z.number().int().min(0)
});

// This schema matches the BotCookie interface in structure.types.ts
export const BotCookieSchema = z.object({
  id: z.string(),
  cookie: z.string(),
  botId: z.string()
});