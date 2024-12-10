import { TrpcService } from "@api/src/trpc/trpc.service";
import { trpcErrorHandler } from "@api/src/trpc/utils";
import { CurrentUserOutput } from "@api/src/user/rpc/output/currentuser.output";
import { UserService } from "@api/src/user/user.service";
import { Injectable, Logger } from "@nestjs/common";
import { TRPCError } from "@trpc/server";
import axios from "axios";
import { z } from "zod";


@Injectable()
export class UserRouter {
  logger = new Logger(UserRouter.name);

  constructor(
    private trpcService: TrpcService,
    private userService: UserService,
  ) { }

  router = this.trpcService.router({
    // get current user
    me: this.trpcService.protectedProcedure
      .meta({
        openapi: { method: 'GET', path: '/user/', tags: ['user'] }
      })
      .input(z.object({}))
      .output(CurrentUserOutput)
      .query(async opts => {
        try {
          const user = await this.userService.findOne(opts.ctx.user!.id);
          if (user.code !== 200) {
            throw new TRPCError({
              message: 'User not found',
              code: 'UNAUTHORIZED'
            });
          }
          const robloxClient = axios.create({
            baseURL: 'https://users.roblox.com/v1/users/',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json'
            }
          });
          let robloxName;
          let bannedOnRoblox = false;
          if (user.data.robloxId) {
            const { data } = await robloxClient.get(`/${user.data.robloxId!}`);
            robloxName = data.name;
            bannedOnRoblox = data.isBanned;
          }

          const outputUser = {
            name: user!.data.name,
            avatar: user!.data.avatar,
            id: user!.data.id!,
            rank: user!.data.rank,
            robloxRank: user!.data.robloxRank,
            balance: user.data.balance,
            robloxName: robloxName ?? user.data.robloxName,
            robloxId: user.data.robloxId?.toString(),
            bannedOnRoblox
          };

          return outputUser;
        } catch (e) {
          this.logger.error(e);
          return trpcErrorHandler(e);
        }
      }),

  });
}