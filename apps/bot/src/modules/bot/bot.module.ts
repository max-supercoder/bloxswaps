import { Module } from "@nestjs/common";
import { AdbService } from "./adb.service";
import { BotService } from "./bot.service";
import { EmulatorService } from "./emulator.service";
import { LuaConfigService } from "./lua-config.service";
import { MessagingService } from "./messaging.service";
import { VipServerService } from "./vip-server.service";

@Module({
  providers: [
    BotService,
    AdbService,
    EmulatorService,
    MessagingService,
    LuaConfigService,
    VipServerService,
  ],
  exports: [
    BotService,
    EmulatorService,
    MessagingService,
    LuaConfigService,
    VipServerService,
  ],
})
export class BotModule {}
