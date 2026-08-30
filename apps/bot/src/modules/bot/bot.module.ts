import { Module } from "@nestjs/common";
import { AdbService } from "./adb.service";
import { AgentRosterService } from "./agent-roster.service";
import { BotService } from "./bot.service";
import { EmulatorService } from "./emulator.service";
import { LuaConfigService } from "./lua-config.service";
import { VipServerService } from "./vip-server.service";

@Module({
  providers: [
    BotService,
    AdbService,
    AgentRosterService,
    EmulatorService,
    LuaConfigService,
    VipServerService,
  ],
  exports: [
    BotService,
    EmulatorService,
    LuaConfigService,
    VipServerService,
    AgentRosterService,
  ],
})
export class BotModule {}
