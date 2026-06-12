import { z } from "zod";

export const inventoryRequestCompletedMessageSchema = z.object({
  requestId: z.string().min(1),
  userId: z.string().min(1),
});

export type InventoryRequestCompletedMessage = z.infer<
  typeof inventoryRequestCompletedMessageSchema
>;
