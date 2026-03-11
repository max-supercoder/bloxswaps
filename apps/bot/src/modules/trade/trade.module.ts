import { forwardRef, Module } from "@nestjs/common";
import { InventoryModule } from "../inventory/inventory.module";
import { PubSubModule } from "../pubsub/pubsub.module";
import { TaskModule } from "../task/task.module";
import { TradeService } from "./trade.service";
import { TradeTimeoutService } from "./trade-timeout.service";

@Module({
  imports: [
    forwardRef(() => InventoryModule),
    forwardRef(() => TaskModule),
    PubSubModule,
  ],
  providers: [TradeService, TradeTimeoutService],
  exports: [TradeService, TradeTimeoutService],
})
export class TradeModule {}
