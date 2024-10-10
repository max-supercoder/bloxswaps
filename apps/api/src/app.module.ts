import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { TrpcModule } from '@api/src/trpc/trpc.module';

@Module({
    imports: [PrismaModule, TrpcModule],
    controllers: [AppController],
    providers: [AppService],
})
export class AppModule { }
