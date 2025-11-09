import { z } from "zod";
import { BaseMessageSchema } from "./base.js";

// Incoming item details (from bot) keyed by inGameName
export const IncomingItemDetailsSchema = z.object({
  displayName: z.string(),
  assetId: z.string(),
  rarity: z.string(),
  type: z.string(),
  year: z.number().int().optional(),
  chroma: z.boolean(),
});

// Inventory update message (bot -> server)
export const UpdateItemDetailsSchema = BaseMessageSchema.extend({
  type: z.literal("update_item_details"),
  items: z.record(IncomingItemDetailsSchema),
});

export type IncomingItemDetails = z.infer<typeof IncomingItemDetailsSchema>;
export type UpdateItemDetailsMessage = z.infer<typeof UpdateItemDetailsSchema>;
