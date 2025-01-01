import { TrpcService } from '@api/src/trpc/trpc.service';
import { CurrentUserOutput } from '@api/src/user/rpc/output/currentuser.output';
import { UserService } from '@api/src/user/user.service';
import { Injectable, Logger } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import axios from 'axios';
import { z } from 'zod';

@Injectable()
export class UserRouter {
  logger = new Logger(UserRouter.name);

  constructor(
    private trpcService: TrpcService,
    private userService: UserService
  ) {}

  router = this.trpcService.router({
    // get current user
    me: this.trpcService.protectedProcedure
      .meta({
        openapi: { method: 'GET', path: '/user/', tags: ['user'] },
      })
      .input(z.object({}))
      .output(CurrentUserOutput)
      .query(async (opts) => {
        try {
          const user = await this.userService.findOne(opts.ctx.user!.id);
          if (user.code !== 200 || !user.data) {
            this.logger.error('User not found or invalid response', user);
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
              this.logger.warn(`Failed to fetch Roblox data: ${error}`);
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
          this.logger.debug('Response data:', responseData);

          return responseData;
        } catch (e) {
          this.logger.error('Error in me procedure:', e);
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Failed to fetch user data',
          });
        }
      }),
  });
}
