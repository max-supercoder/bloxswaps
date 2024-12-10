import { Module } from '@nestjs/common';
import { TrpcService } from './trpc.service';
import { TrpcRouter } from './trpc.router';
import { UserModule } from '@api/src/user/user.module';
import { TRPCContext } from '@api/src/trpc/trpc-context';

@Module({
    imports: [
        UserModule
    ],
    controllers: [],
    providers: [TrpcRouter, TrpcService, TRPCContext]
})
export class TrpcModule { }
