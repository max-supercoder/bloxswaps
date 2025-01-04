import { Module } from '@nestjs/common';
import { TRPCModule } from 'nestjs-trpc';
import { JWTRModule } from '../jwtr/jwtr.module';
import { AppContext } from './context/app.context';
import { LoggerMiddleware } from './middleware/logger.middleware';
import { ProtectedMiddleware } from './middleware/protected.middleware';
import { TrpcPanelController } from './trpc-panel.controller';

@Module({
  imports: [
    TRPCModule.forRoot({
      autoSchemaFile: '../../packages/trpc/src',
      context: AppContext,
    }),
    JWTRModule,
  ],
  controllers: [TrpcPanelController],
  providers: [LoggerMiddleware, ProtectedMiddleware, AppContext],
})
export class TrpcModule {}
