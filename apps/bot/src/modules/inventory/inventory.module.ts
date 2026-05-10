import { ItemQuantityService } from "@bloxswaps/nest";
import { Module } from "@nestjs/common";
import { SocialModule } from "../social/social.module";
import { InventoryService } from "./inventory.service";
import { ItemDetailsCacheService } from "./item-details-cache.service";

@Module({
  imports: [SocialModule],
  providers: [InventoryService, ItemQuantityService, ItemDetailsCacheService],
  exports: [InventoryService, ItemDetailsCacheService],
})
export class InventoryModule {}
