import { Module } from '@nestjs/common';
import { TradeCleanupService } from './trade-cleanup.service';
import { TradeController } from './trade.controller';
import { TradeService } from './trade.service';
import { UserModule } from '../user/user.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [UserModule, SettingsModule],
  providers: [TradeService, TradeCleanupService],
  controllers: [TradeController],
})
export class TradeModule {}
