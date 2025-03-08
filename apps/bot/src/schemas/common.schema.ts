import { z } from 'zod';
import { ItemCategory } from '@prisma/client';

// This schema should match the BaseItem interface in structure.types.ts
export const BaseItemSchema = z.object({
  inGameName: z.string(),
  displayName: z.string().optional(),
  category: z.nativeEnum(ItemCategory),
  quantity: z.number().int().min(0),
  rarity: z.string().optional().default('Common'),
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