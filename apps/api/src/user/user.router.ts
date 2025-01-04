import { TRPCError } from '@trpc/server';
import axios from 'axios';
import { Ctx, Query, Router, UseMiddlewares } from 'nestjs-trpc';
import { ProtectedMiddleware } from '../trpc/middleware/protected.middleware';
import { CurrentUserOutputSchema } from './currentuser.output';
import { UserService } from './user.service';

@Router({ alias: 'user' })
export class UserRouter {
  constructor(private userService: UserService) {}

  @Query({
    output: CurrentUserOutputSchema,
  })
  @UseMiddlewares(ProtectedMiddleware)
  async getCurrentUser(@Ctx() ctx: { user: { robloxId: string } }) {
    let user;
    try {
      user = await this.userService.findOne(ctx.user.robloxId);
      if (user.code !== 200 || !user.data) {
        throw new TRPCError({
          message: 'User not found',
          code: 'UNAUTHORIZED',
        });
      }
    } catch (e) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch user data from service',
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
        console.error('Failed to fetch Roblox data', error);
      }
    }

    try {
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

      return responseData;
    } catch (e) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to process user data',
      });
    }
  }
}
