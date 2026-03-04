import { z } from "zod";
import { ItemsMapSchema } from "../shared/common.schema";

// BotInventorySchema to match the actual data structure
export const BotInventorySchema = z.object({
  items: ItemsMapSchema,
  id: z.string(),
  name: z.string(),
  type: z.string().optional(),
  game: z.string().optional(),
});
