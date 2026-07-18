import { TRADE_CLEANUP_QUEUE_NAME } from "@bloxswaps/common";
import {
  ItemQuantityService,
  TradeCancellationService,
  TradeUtilsService,
} from "@bloxswaps/nest";
import { BullModule } from "@nestjs/bullmq";
import { forwardRef, Module } from "@nestjs/common";
import { TRADE_SETTLE_QUEUE_NAME } from "../../constants/trade.constants";
import { TaskModule } from "../task/task.module";
import { TradeService } from "./trade.service";
import { TradeSettleConsumer } from "./trade-settle.consumer";
import { TradeTimeoutService } from "./trade-timeout.service";

@Module({
  imports: [
    forwardRef(() => TaskModule),
    BullModule.registerQueue({ name: TRADE_SETTLE_QUEUE_NAME }),
    BullModule.registerQueue({ name: TRADE_CLEANUP_QUEUE_NAME }),
  ],
  providers: [
    TradeService,
    TradeTimeoutService,
    TradeCancellationService,
    ItemQuantityService,
    TradeUtilsService,
    TradeSettleConsumer,
  ],
  exports: [TradeService, TradeTimeoutService],
})
export class TradeModule {}
