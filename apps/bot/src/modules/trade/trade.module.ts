import { forwardRef, Module } from "@nestjs/common";
import { TradeService } from "./trade.service";
import { TradeTimeoutService } from "./trade-timeout.service";
import { InventoryModule } from "../inventory/inventory.module";
import { TaskModule } from "../task/task.module";
import { PubSubModule } from "../pubsub/pubsub.module";

@Module({
  imports: [forwardRef(() => InventoryModule), forwardRef(() => TaskModule), PubSubModule],
  providers: [TradeService, TradeTimeoutService],
  exports: [TradeService, TradeTimeoutService],
})
export class TradeModule {}
