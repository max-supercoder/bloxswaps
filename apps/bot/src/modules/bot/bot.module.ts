import { Module } from "@nestjs/common";
import { AdbService } from "./adb.service";
import { BotService } from "./bot.service";
import { LuaConfigService } from "./lua-config.service";
import { MessagingService } from "./messaging.service";
import { VipServerService } from "./vip-server.service";

@Module({
  providers: [
    BotService,
    AdbService,
    MessagingService,
    LuaConfigService,
    VipServerService,
  ],
  exports: [BotService, MessagingService, LuaConfigService, VipServerService],
})
export class BotModule {}
