import { TRPCError } from '@trpc/server';
import axios from 'axios';
import { Ctx, Query, Router } from 'nestjs-trpc';
import { CurrentUserOutputSchema } from './currentuser.output';
import { UserService } from './user.service';

@Router({ alias: 'user' })
export class UserRouter {
  constructor(private userService: UserService) {}

  @Query({
    output: CurrentUserOutputSchema,
  })
  async getCurrentUser(@Ctx() ctx: { user: { id: string } }) {
    try {
      const user = await this.userService.findOne(ctx.user.id);
      if (user.code !== 200 || !user.data) {
        throw new TRPCError({
          message: 'User not found',
          code: 'UNAUTHORIZED',
        });
      }

      let robloxName = null;
      let bannedOnRoblox = false;

      if (user.data.robloxId) {
        try {
          const robloxClient = axios.create({
            baseURL: 'https://users.roblox.com/v1/users/',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
          });
          const { data } = await robloxClient.get(`/${user.data.robloxId}`);
          robloxName = data.name ?? null;
          bannedOnRoblox = Boolean(data.isBanned);
        } catch (error) {
          // If the request fails, we will not throw an error, but we will log it
          console.error('Failed to fetch Roblox data', error);
        }
      }

      const responseData = {
        id: user.data.id?.toString() ?? null,
        name: user.data.name?.toString() ?? null,
        avatar: user.data.avatar?.toString() ?? null,
        rank: user.data.rank?.toString() ?? null,
        robloxRank: user.data.robloxRank?.toString() ?? null,
        balance: Number(user.data.balance || 0),
        robloxName: robloxName ?? user.data.robloxName ?? null,
        robloxId: user.data.robloxId?.toString() ?? null,
        bannedOnRoblox: Boolean(bannedOnRoblox),
      };

      // Log the response data for debugging

      return responseData;
    } catch (e) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch user data',
      });
    }
  }
}
