import { z } from "zod";
import { ItemsMapSchema } from "../shared/common.schema.js";

// Updated UserInventorySchema to use the same dictionary base
export const UserInventorySchema = z.object({
  userId: z.string(),
  items: ItemsMapSchema,
});

// Update the BotInventorySchema to match the actual data structure
export const BotInventorySchema = z.object({
  items: ItemsMapSchema,
  id: z.string(),
  name: z.string(),
  type: z.string().optional(),
  game: z.string().optional(),
});
