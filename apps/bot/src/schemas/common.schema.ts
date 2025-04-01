import { ItemRarity } from '@bloxswaps/database';
import { z } from 'zod';

export const ItemDetailsSchema = z.object({
    inGameName: z.string(),
    displayName: z.string(),
    rarity: z.nativeEnum(ItemRarity),
    type: z.string(),
    assetId: z.string(),
    year: z.number().int().optional(),
    chroma: z.boolean()
});

export const ItemsMapSchema = z.record(z.string(), z.object({
    quantity: z.number().int().min(0)
}));
