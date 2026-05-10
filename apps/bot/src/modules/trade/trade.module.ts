import {
  ItemQuantityService,
  TradeCancellationService,
  TradeUtilsService,
} from "@bloxswaps/nest";
import { forwardRef, Module } from "@nestjs/common";
import { TaskModule } from "../task/task.module";
import { TradeService } from "./trade.service";
import { TradeTimeoutService } from "./trade-timeout.service";

@Module({
  imports: [forwardRef(() => TaskModule)],
  providers: [
    TradeService,
    TradeTimeoutService,
    TradeCancellationService,
    ItemQuantityService,
    TradeUtilsService,
  ],
  exports: [TradeService, TradeTimeoutService],
})
export class TradeModule {}
