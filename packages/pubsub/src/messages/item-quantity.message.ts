import { z } from 'zod';

export const itemQuantitySchema = z.object({
  itemDetailsId: z.string().min(1),
  availableQuantity: z.number().min(0),
});

export type ItemQuantity = z.infer<typeof itemQuantitySchema>;
