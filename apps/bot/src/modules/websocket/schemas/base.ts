import { z } from "zod";
import {
  ItemsMapSchema,
  normalizeInventoryQuantity,
  normalizeLuaArrayLike,
} from "../../../schemas/shared/common.schema";

// Base message schema that all messages must have
export const BaseMessageSchema = z.object({
  type: z.string(),
  botId: z.string(),
  messageId: z.string().optional(),
  timestamp: z.number().optional(),
});

const InventoryDebugEntrySchema = z.object({
  name: z.string(),
  section: z.string(),
  quantity: z.preprocess(
    normalizeInventoryQuantity,
    z.number().int().positive(),
  ),
});

const InventoryDebugSchema = z.object({
  rawItems: z
    .preprocess(normalizeLuaArrayLike, z.array(InventoryDebugEntrySchema))
    .default([]),
  droppedUnknownType: z
    .preprocess(normalizeLuaArrayLike, z.array(InventoryDebugEntrySchema))
    .default([]),
});

// GameData schema that matches the actual Lua data format
export const GameDataSchema = z.object({
  userInventory: ItemsMapSchema.optional(), // Record<string, number> from Lua
  botInventory: ItemsMapSchema.optional(), // Record<string, number> from Lua
  botInventoryDebug: InventoryDebugSchema.optional(),
});

export type GameData = z.infer<typeof GameDataSchema>;

export const TradeItemSchema = z.object({
  name: z.string(),
  quantity: z.number(),
  category: z.string(),
});

export type TradeItem = z.infer<typeof TradeItemSchema>;
