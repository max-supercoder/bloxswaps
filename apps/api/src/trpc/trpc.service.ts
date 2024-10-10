import { Injectable } from '@nestjs/common';
import { TRPCError, initTRPC } from '@trpc/server';
import { OpenApiMeta } from 'trpc-openapi';
import { Context } from './trpc-context';

@Injectable()
export class TrpcService {
    trpc = initTRPC.context<Context>().meta<OpenApiMeta>().create();

    isAuthed = this.trpc.middleware(opts => {
        const { ctx } = opts;
        if (!ctx.authorized) {
            throw new TRPCError({
                message: ctx.message,
                code: 'UNAUTHORIZED'
            });
        }
        return opts.next({
            ctx: {
                user: ctx.user
            }
        });
    });

    isAdmin = this.trpc.middleware(opts => {
        const { ctx } = opts;
        // rank === 1 is admin
        // rank === 0 is user
        if (!ctx.authorized || ctx?.user?.rank !== '1') {
            throw new TRPCError({
                message: 'Unauthorized',
                code: 'UNAUTHORIZED'
            });
        }
        return opts.next({
            ctx: {
                user: ctx.user
            }
        });
    });

    // unauthenticated calls
    procedure = this.trpc.procedure;

    // admin calls - requires bearer token and admin role
    adminProcedure = this.trpc.procedure.use(this.isAdmin);

    // authenticated calls - requires bearer token
    protectedProcedure = this.trpc.procedure.use(this.isAuthed);

    router = this.trpc.router;

    mergeRouters = this.trpc.mergeRouters;
}
