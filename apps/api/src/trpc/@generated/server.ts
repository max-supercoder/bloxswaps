import { initTRPC } from '@trpc/server';
import { z } from 'zod';

const t = initTRPC.create();
const publicProcedure = t.procedure;

const appRouter = t.router({
  user: t.router({
    getCurrentUser: publicProcedure
      .output(
        z.object({
          id: z.string(),
          name: z.string(),
          avatar: z.string().nullable(),
          rank: z.string(),
          robloxRank: z.string().nullable(),
          balance: z.number().default(0),
          robloxName: z.string().nullable(),
          robloxId: z.string().nullable(),
          bannedOnRoblox: z.boolean().default(false),
        })
      )
      .query(async () => 'PLACEHOLDER_DO_NOT_REMOVE' as any),
  }),
});
export type AppRouter = typeof appRouter;
