import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { PubSubModule } from "../pubsub/pubsub.module";
import { SettingModule } from "../setting/setting.module";
import { UserModule } from "../user/user.module";
import { TradeConsumer } from "./trade.consumer";
import { TradeController } from "./trade.controller";
import { TradeService } from "./trade.service";

@Module({
  imports: [
    BullModule.registerQueue({
      name: "trade",
    }),
    UserModule,
    SettingModule,
    BotModule,
    PubSubModule,
  ],
  exports: [TradeService],
  providers: [TradeService, TradeConsumer],
  controllers: [TradeController],
})
export class TradeModule {}
