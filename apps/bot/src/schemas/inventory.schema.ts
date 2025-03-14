import { z } from 'zod';
import { ItemCategory } from '@bloxswaps/database';
import { BaseItemSchema, CategoryInventoryMapSchema, BotInventoryDataSchema } from './common.schema.js';

export const UserInventorySchema = z.object({
  userId: z.string(),
  inventory: z.array(BaseItemSchema)
});

// This schema represents a simplified inventory item for the bot
export const BotInventoryItemSchema = z.object({
  inGameName: z.string(),
  category: z.nativeEnum(ItemCategory),
  quantity: z.number().int().min(0)
});

// This schema is for the API/socket interface, not the database model
export const BotInventorySchema = z.object({
  id: z.string(),
  name: z.string(),
  inventory: z.array(BotInventoryItemSchema)
});

// This schema matches the Bot interface in structure.types.ts
export const BotSchema = z.object({
  id: z.string(),
  inventories: z.array(BotInventoryDataSchema).optional(),
  createdAt: z.date(),
  placeId: z.string().nullable().optional(),
  accessCode: z.string().nullable().optional(),
  port: z.number().nullable().optional(),
});

export const ItemDetailsArraySchema = z.array(BaseItemSchema);
