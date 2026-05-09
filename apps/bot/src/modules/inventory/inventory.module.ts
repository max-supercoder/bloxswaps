import { forwardRef, Module } from "@nestjs/common";
import { SocialModule } from "../social/social.module";
import { TradeModule } from "../trade/trade.module";
import { AutomatedSyncService } from "./automated-sync.service";
import { InventoryService } from "./inventory.service";
import { ItemDetailsCacheService } from "./item-details-cache.service";
import { QuantityCalculatorService } from "./quantity-calculator.service";

@Module({
  imports: [forwardRef(() => TradeModule), SocialModule],
  providers: [
    InventoryService,
    QuantityCalculatorService,
    AutomatedSyncService,
    ItemDetailsCacheService,
  ],
  exports: [
    InventoryService,
    QuantityCalculatorService,
    AutomatedSyncService,
    ItemDetailsCacheService,
  ],
})
export class InventoryModule {}
