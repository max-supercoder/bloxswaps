import { Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { InventoryModule } from "../inventory/inventory.module";
import { TradeModule } from "../trade/trade.module";
import { UserModule } from "../user/user.module";
import { RealtimeController } from "./realtime.controller";
import { RealtimeService } from "./realtime.service";

@Module({
  imports: [TradeModule, InventoryModule, UserModule, BotModule],
  providers: [RealtimeService],
  controllers: [RealtimeController],
})
export class RealtimeModule {}
