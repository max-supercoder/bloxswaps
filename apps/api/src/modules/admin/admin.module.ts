import { Module } from "@nestjs/common";
import { PriceModule } from "../price/price.module";
import { SettingModule } from "../setting/setting.module";
import { TradeModule } from "../trade/trade.module";
import { TransactionModule } from "../transaction/transaction.module";
import { UserModule } from "../user/user.module";
import { PriceAdminController } from "./price.admin.controller";
import { SettingAdminController } from "./setting.admin.controller";
import { TradeAdminController } from "./trade.admin.controller";
import { TransactionAdminController } from "./transaction.admin.controller";
import { UserAdminController } from "./user.admin.controller";

@Module({
  imports: [
    UserModule,
    PriceModule,
    TradeModule,
    SettingModule,
    TransactionModule,
  ],
  controllers: [
    UserAdminController,
    PriceAdminController,
    TradeAdminController,
    SettingAdminController,
    TransactionAdminController,
  ],
})
export class AdminModule {}
