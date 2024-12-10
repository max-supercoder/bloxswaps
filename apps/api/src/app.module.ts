import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { TrpcModule } from '@api/src/trpc/trpc.module';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { RobloxStrategy } from '@api/src/auth/strategy/roblox.strategy';
import { TradeModule } from './trade/trade.module';
import { JWTRModule } from '@api/src/jwtr/jwtr.module';

@Module({
    imports: [JWTRModule, PrismaModule, TrpcModule, AuthModule, UserModule, TradeModule],
    controllers: [AppController],
    providers: [AppService, RobloxStrategy],
})
export class AppModule { }
