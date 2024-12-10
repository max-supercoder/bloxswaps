import { INestApplication, Injectable } from '@nestjs/common';
import * as trpcExpress from '@trpc/server/adapters/express';
import type { } from 'trpc-openapi';
import { TrpcService } from './trpc.service';
import { UserRouter } from '@api/src/user/rpc/user.router';
import { TRPCContext } from '@api/src/trpc/trpc-context';

@Injectable()
export class TrpcRouter {
    constructor(
        private readonly trpcService: TrpcService,
        private readonly userRouter: UserRouter
    ) { }

    appRouter = this.trpcService.router({
        user: this.userRouter.router
    });

    async applyMiddleware(app: INestApplication) {
        app.use(
            '/trpc',
            trpcExpress.createExpressMiddleware({
                router: this.appRouter as any,
                createContext: TRPCContext.createTRPCContext
            })
        );
    }
}

export type AppRouter = TrpcRouter['appRouter'];
