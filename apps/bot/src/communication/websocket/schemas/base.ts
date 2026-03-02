import { z } from "zod";
import { ItemsMapSchema } from "../../../schemas/shared/common.schema.js";

// Base message schema that all messages must have
export const BaseMessageSchema = z.object({
  type: z.string(),
  botId: z.string(),
  messageId: z.string().optional(),
  timestamp: z.number().optional(),
});

export type BaseMessage = z.infer<typeof BaseMessageSchema>;

const InventoryDebugEntrySchema = z.object({
  name: z.string(),
  section: z.string(),
  quantity: z.number().int().positive(),
});

const InventoryDebugSchema = z.object({
  rawItems: z.array(InventoryDebugEntrySchema).default([]),
  droppedUnknownType: z.array(InventoryDebugEntrySchema).default([]),
});

// GameData schema that matches the actual Lua data format
export const GameDataSchema = z.object({
  userInventory: ItemsMapSchema.optional(), // Record<string, number> from Lua
  botInventory: ItemsMapSchema.optional(), // Record<string, number> from Lua
  botInventoryDebug: InventoryDebugSchema.optional(),
});

export type GameData = z.infer<typeof GameDataSchema>;

// TradeItem schema that matches the internal interface
export const TradeItemSchema = z.object({
  name: z.string(),
  quantity: z.number(),
  category: z.string(),
});
