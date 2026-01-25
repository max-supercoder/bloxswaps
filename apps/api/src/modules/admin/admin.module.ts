import { Module } from '@nestjs/common';
import { PriceModule } from '../price/price.module';
import { TradeModule } from '../trade/trade.module';
import { UserModule } from '../user/user.module';
import { PriceAdminController } from './price.admin.controller';
import { TradeAdminController } from './trade.admin.controller';
import { UserAdminController } from './user.admin.controller';

@Module({
  imports: [UserModule, PriceModule, TradeModule],
  controllers: [UserAdminController, PriceAdminController, TradeAdminController],
})
export class AdminModule {}
