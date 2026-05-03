import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { ItemModule } from "../item/item.module";
import { PubSubModule } from "../pubsub/pubsub.module";
import { RedisModule } from "../redis/redis.module";
import { SettingModule } from "../setting/setting.module";
import { UserModule } from "../user/user.module";
import { AllocateBotsStep } from "./steps/allocate-bots.step";
import { BalanceCheckStep } from "./steps/balance-check.step";
import { BanCheckStep } from "./steps/ban-check.step";
import { CooldownCheckStep } from "./steps/cooldown-check.step";
import { EnrichInputStep } from "./steps/enrich-input.step";
import { ItemCountsCheckStep } from "./steps/item-counts-check.step";
import { OngoingTradeCheckStep } from "./steps/ongoing-trade-check.step";
import { PersistTradeStep } from "./steps/persist-trade.step";
import { PublishQuantityStep } from "./steps/publish-quantity.step";
import { TradeActiveCheckStep } from "./steps/trade-active-check.step";
import { UserInventoryCheckStep } from "./steps/user-inventory-check.step";
import { TradeConsumer } from "./trade.consumer";
import { TradeController } from "./trade.controller";
import { TradeService } from "./trade.service";
import { TradeUtilsService } from "./trade-utils.service";

@Module({
  imports: [
    BullModule.registerQueue({
      name: "trade",
    }),
    UserModule,
    ItemModule,
    SettingModule,
    BotModule,
    PubSubModule,
    RedisModule,
  ],
  exports: [TradeService],
  providers: [
    TradeService,
    TradeConsumer,
    BanCheckStep,
    TradeActiveCheckStep,
    ItemCountsCheckStep,
    OngoingTradeCheckStep,
    CooldownCheckStep,
    EnrichInputStep,
    BalanceCheckStep,
    UserInventoryCheckStep,
    AllocateBotsStep,
    PersistTradeStep,
    PublishQuantityStep,
    TradeUtilsService,
  ],
  controllers: [TradeController],
})
export class TradeModule {}
