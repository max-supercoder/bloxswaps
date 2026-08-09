import { Module } from "@nestjs/common";
import { GiveawayModule } from "../giveaway/giveaway.module";
import { ItemModule } from "../item/item.module";
import { PriceModule } from "../price/price.module";
import { SettingModule } from "../setting/setting.module";
import { StatModule } from "../stat/stat.module";
import { TradeModule } from "../trade/trade.module";
import { TransactionModule } from "../transaction/transaction.module";
import { UserModule } from "../user/user.module";
import { GiveawayAdminController } from "./giveaway.admin.controller";
import { ItemAdminController } from "./item.admin.controller";
import { ItemGroupAdminController } from "./item-group.admin.controller";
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
    ItemModule,
    GiveawayModule,
    StatModule,
  ],
  controllers: [
    UserAdminController,
    PriceAdminController,
    TradeAdminController,
    SettingAdminController,
    TransactionAdminController,
    ItemAdminController,
    ItemGroupAdminController,
    GiveawayAdminController,
  ],
})
export class AdminModule {}
