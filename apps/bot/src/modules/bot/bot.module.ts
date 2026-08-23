import { Module } from "@nestjs/common";
import { AdbService } from "./adb.service";
import { BotService } from "./bot.service";
import { EmulatorService } from "./emulator.service";
import { LuaConfigService } from "./lua-config.service";
import { VipServerService } from "./vip-server.service";

@Module({
  providers: [
    BotService,
    AdbService,
    EmulatorService,
    LuaConfigService,
    VipServerService,
  ],
  exports: [BotService, EmulatorService, LuaConfigService, VipServerService],
})
export class BotModule {}
