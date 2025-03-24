import { Module } from '@nestjs/common';
import { TradeController } from './trade.controller';
import { TradeService } from './trade.service';

@Module({
  providers: [TradeService],
  controllers: [TradeController],
})
export class TradeModule {}
