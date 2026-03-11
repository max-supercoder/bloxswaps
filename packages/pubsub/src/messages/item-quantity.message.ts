import { z } from "zod";

export const itemQuantityMessageSchema = z.object({
  itemDetailsId: z.string().min(1),
  availableQuantity: z.number().min(0),
});

export type ItemQuantityMessage = z.infer<typeof itemQuantityMessageSchema>;
