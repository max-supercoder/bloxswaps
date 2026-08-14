import { Module } from "@nestjs/common";
import { BotModule } from "../bot/bot.module";
import { ItemModule } from "../item/item.module";
import { SettingModule } from "../setting/setting.module";
import { InventoryController } from "./inventory.controller";
import { InventoryService } from "./inventory.service";

@Module({
  imports: [BotModule, ItemModule, SettingModule],
  providers: [InventoryService],
  exports: [InventoryService],
  controllers: [InventoryController],
})
export class InventoryModule {}
