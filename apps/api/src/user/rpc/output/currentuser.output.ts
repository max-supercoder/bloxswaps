import { z } from 'zod';

export const CurrentUserOutput = z.object({
    id: z.string(),
    name: z.string(),
    avatar: z.string().nullable(),
    rank: z.string(),
    robloxRank: z.string().nullable(),
    balance: z.number().default(0),
    robloxName: z.string().nullable(),
    robloxId: z.string().nullable(),
    bannedOnRoblox: z.boolean().default(false)
});
