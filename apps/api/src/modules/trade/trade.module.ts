import { Module } from '@nestjs/common';
import { UserService } from '../user/user.service';
import { TradeCleanupService } from './trade-cleanup.service';
import { TradeController } from './trade.controller';
import { TradeService } from './trade.service';

@Module({
  providers: [TradeService, TradeCleanupService, UserService],
  controllers: [TradeController],
})
export class TradeModule {}
