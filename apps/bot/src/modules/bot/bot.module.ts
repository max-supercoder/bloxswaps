import { forwardRef, Module } from "@nestjs/common";
import { InventoryModule } from "../inventory/inventory.module";
import { AdbService } from "./adb.service";
import { BotService } from "./bot.service";
import { BotDatabaseService } from "./bot-database.service";
import { LuaConfigService } from "./lua-config.service";
import { MessagingService } from "./messaging.service";
import { VipServerService } from "./vip-server.service";

@Module({
  imports: [forwardRef(() => InventoryModule)],
  providers: [
    BotService,
    BotDatabaseService,
    AdbService,
    MessagingService,
    LuaConfigService,
    VipServerService,
  ],
  exports: [
    BotService,
    BotDatabaseService,
    MessagingService,
    LuaConfigService,
    VipServerService,
  ],
})
export class BotModule {}
