import { Module } from '@nestjs/common';
import { BotModule } from '../bot/bot.module';
import { SettingModule } from '../setting/setting.module';
import { UserModule } from '../user/user.module';
import { TradeCleanupService } from './trade-cleanup.service';
import { TradeController } from './trade.controller';
import { TradeService } from './trade.service';

@Module({
  imports: [UserModule, SettingModule, BotModule],
  exports: [TradeService],
  providers: [TradeService, TradeCleanupService],
  controllers: [TradeController],
})
export class TradeModule {}
