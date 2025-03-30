import { ItemRarity } from '@bloxswaps/database';
import { z } from 'zod';

export const ItemDetailsSchema = z.object({
    inGameName: z.string(),
    displayName: z.string(),
    category: z.string(),
    rarity: z.nativeEnum(ItemRarity),
    type: z.string(),
    assetId: z.string(),
    year: z.number().int().optional(),
    chroma: z.boolean()
});

export const CategoryInventoryMapSchema = z.record(z.string(), z.object({
    category: z.string(),
    quantity: z.number().int().min(0)
}));
