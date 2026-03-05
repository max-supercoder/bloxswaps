import { forwardRef, Module } from "@nestjs/common";
import { InventoryService } from "./inventory.service";
import { QuantityCalculatorService } from "./quantity-calculator.service";
import { AutomatedSyncService } from "./automated-sync.service";
import { ItemDetailsCacheService } from "./item-details-cache.service";
import { TradeModule } from "../trade/trade.module";
import { SocialModule } from "../social/social.module";

@Module({
  imports: [forwardRef(() => TradeModule), SocialModule],
  providers: [InventoryService, QuantityCalculatorService, AutomatedSyncService, ItemDetailsCacheService],
  exports: [InventoryService, QuantityCalculatorService, AutomatedSyncService, ItemDetailsCacheService],
})
export class InventoryModule {}
