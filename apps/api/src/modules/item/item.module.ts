import { ItemQuantityService } from "@bloxswaps/nest";
import { Module } from "@nestjs/common";
import { ItemController } from "./item.controller";
import { ItemService } from "./item.service";

@Module({
  controllers: [ItemController],
  providers: [ItemService, ItemQuantityService],
  exports: [ItemService],
})
export class ItemModule {}
