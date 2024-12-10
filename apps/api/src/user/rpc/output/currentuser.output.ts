import { z } from 'zod';

export const CurrentUserOutput = z.object({
    name: z.string().nullable().optional(),
    avatar: z.string().nullable().optional(),
    id: z.string(),
    robloxName: z.string().optional(),
    robloxId: z.string().optional(),
    bannedOnRoblox: z.boolean(),
    rank: z.number(),
    balance: z.number(),
    robloxRank: z.number()
});
