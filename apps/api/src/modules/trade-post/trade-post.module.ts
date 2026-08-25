import { Module } from "@nestjs/common";
import { InventoryModule } from "../inventory/inventory.module";
import { ItemModule } from "../item/item.module";
import { TradePostController } from "./trade-post.controller";
import { TradePostService } from "./trade-post.service";

@Module({
  imports: [InventoryModule, ItemModule],
  providers: [TradePostService],
  controllers: [TradePostController],
})
export class TradePostModule {}
