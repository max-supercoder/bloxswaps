import { z } from 'zod';

export const inventoryUpdateSchema = z.object({
  itemDetailsId: z.string().min(1),
  quantity: z.number().min(0),
});

export type InventoryUpdate = z.infer<typeof inventoryUpdateSchema>;
