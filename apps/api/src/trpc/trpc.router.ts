import { INestApplication, Injectable } from '@nestjs/common';
import * as trpcExpress from '@trpc/server/adapters/express';
import type { } from 'trpc-openapi';
import z from 'zod';
import { TrpcService } from './trpc.service';
import { createTRPCContext } from '@api/src/trpc/trpc-context';

@Injectable()
export class TrpcRouter {
    constructor(
        private readonly trpcService: TrpcService,
    ) { }

    appRouter = this.trpcService.router({
        hello: this.trpcService.procedure.input(z.void()).output(z.string()).query(() => 'hello')
    });

    async applyMiddleware(app: INestApplication) {
        app.use(
            '/trpc',
            trpcExpress.createExpressMiddleware({
                router: this.appRouter as any,
                createContext: createTRPCContext
            })
        );
    }
}

export type AppRouter = TrpcRouter['appRouter'];
